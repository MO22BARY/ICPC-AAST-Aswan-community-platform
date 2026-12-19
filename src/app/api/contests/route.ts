// src/app/api/contests/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageContests } from "@/lib/roles";
import { fetchCfProblemset, cfProblemKey } from "@/lib/duels";
import {
  contestProblemLabel,
  parseContestProblemInput,
  CONTEST_DEFAULT_BASE_POINTS,
} from "@/lib/contests";

export const dynamic = "force-dynamic";

const createContestSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(120),
  description: z.string().trim().max(500).optional().nullable(),
  durationMinutes: z.number().int().min(15).max(300).default(120),
  problems: z
    .array(
      z.object({
        input: z.string().trim().min(2),
        name: z.string().trim().max(200).optional(),
        rating: z.number().int().min(800).max(3500).optional().nullable(),
        basePoints: z.number().int().min(100).max(10000),
      })
    )
    .min(1, "Add at least 1 problem.")
    .max(12, "At most 12 problems per contest."),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;
  const canCreate = canManageContests(session.user.role);

  const [me, contests] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, cfHandle: true, isVerified: true },
    }),
    prisma.contest.findMany({
      where: { status: { in: ["UPCOMING", "LIVE", "ENDED"] } },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 50,
      include: {
        createdBy: { select: { id: true, username: true, name: true } },
        _count: { select: { problems: true, participants: true } },
        participants: {
          where: { userId },
          select: { id: true, totalScore: true, solvedCount: true },
        },
      },
    }),
  ]);

  return NextResponse.json({
    currentUser: {
      id: userId,
      cfHandle: me?.cfHandle ?? null,
      isVerified: Boolean(me?.isVerified && me?.cfHandle),
      canCreate,
    },
    contests: contests.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      durationMinutes: c.durationMinutes,
      status: c.status,
      startedAt: c.startedAt,
      endsAt: c.endsAt,
      endedAt: c.endedAt,
      createdAt: c.createdAt,
      createdBy: c.createdBy,
      problemCount: c._count.problems,
      participantCount: c._count.participants,
      joined: c.participants.length > 0,
      myScore: c.participants[0]?.totalScore ?? null,
      mySolved: c.participants[0]?.solvedCount ?? null,
    })),
  });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageContests(session.user.role)) {
    return NextResponse.json({ error: "Forbidden — staff only." }, { status: 403 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = createContestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid contest details." },
      { status: 400 }
    );
  }

  // Resolve Codeforces problem names/ratings from cached problemset when omitted
  let cfLookup: Map<string, { name: string; rating: number | null }> | null = null;
  const needsLookup = parsed.data.problems.some((p) => !p.name);
  if (needsLookup) {
    try {
      const pool = await fetchCfProblemset();
      cfLookup = new Map();
      for (const item of pool) {
        cfLookup.set(cfProblemKey(item.contestId, item.index), {
          name: item.name,
          rating: typeof item.rating === "number" ? item.rating : null,
        });
      }
    } catch {
      cfLookup = null;
    }
  }

  const seen = new Set<string>();
  const resolvedProblems: {
    order: number;
    label: string;
    contestIdCf: number;
    index: string;
    problemId: string;
    name: string;
    rating: number | null;
    problemUrl: string;
    basePoints: number;
  }[] = [];

  for (let i = 0; i < parsed.data.problems.length; i++) {
    const item = parsed.data.problems[i];
    const parsedProb = parseContestProblemInput(item.input);
    if (!parsedProb) {
      return NextResponse.json(
        { error: `Invalid Codeforces problem "${item.input}". Use a code like 1900A or a Codeforces URL.` },
        { status: 400 }
      );
    }
    if (seen.has(parsedProb.problemId)) {
      return NextResponse.json(
        { error: `Duplicate problem ${parsedProb.problemId} in contest.` },
        { status: 400 }
      );
    }
    seen.add(parsedProb.problemId);

    const meta = cfLookup?.get(parsedProb.problemId);
    resolvedProblems.push({
      order: i,
      label: contestProblemLabel(i),
      contestIdCf: parsedProb.contestId,
      index: parsedProb.index,
      problemId: parsedProb.problemId,
      name: item.name?.trim() || meta?.name || `Problem ${parsedProb.problemId}`,
      rating: item.rating ?? meta?.rating ?? null,
      problemUrl: parsedProb.problemUrl,
      basePoints:
        item.basePoints || CONTEST_DEFAULT_BASE_POINTS[Math.min(i, CONTEST_DEFAULT_BASE_POINTS.length - 1)],
    });
  }

  const contest = await prisma.contest.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description || null,
      durationMinutes: parsed.data.durationMinutes,
      status: "UPCOMING",
      createdById: session.user.id,
      problems: {
        create: resolvedProblems,
      },
    },
    include: {
      problems: { orderBy: { order: "asc" } },
    },
  });

  return NextResponse.json({ contest }, { status: 201 });
}

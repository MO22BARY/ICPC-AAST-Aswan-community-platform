// src/app/api/sheets/route.ts
// Powers WorkspaceContext.fetchSheets() — returns BOTH global and squad-scoped
// sheets in one call, matching the Dual-Task System's { global, squad } shape.

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role, Visibility, Platform } from "@prisma/client";
import { buildProblemIdFromUrl } from "@/lib/codeforces";

// GET /api/sheets?squadId=xxx
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const requestedSquadId = searchParams.get("squadId");
  let effectiveSquadId: string | undefined = undefined;

  if (requestedSquadId) {
    if (session.user.role === Role.ADMIN) {
      effectiveSquadId = requestedSquadId;
    } else if (session.user.role === Role.MENTOR) {
      const squad = await prisma.squad.findUnique({
        where: { id: requestedSquadId },
        select: { mentorId: true },
      });
      if (!squad || squad.mentorId !== session.user.id) {
        return NextResponse.json(
          { error: "Forbidden — you do not have access to this squad's sheets" },
          { status: 403 }
        );
      }
      effectiveSquadId = requestedSquadId;
    } else {
      if (session.user.squadId !== requestedSquadId) {
        return NextResponse.json(
          { error: "Forbidden — you do not have access to this squad's sheets" },
          { status: 403 }
        );
      }
      effectiveSquadId = requestedSquadId;
    }
  } else {
    effectiveSquadId = session.user.squadId ?? undefined;
  }

  const userId = session.user.id;

  const [globalSheets, squadSheets, solvedCfProblemIds] = await Promise.all([
    prisma.sheet.findMany({
      where: { visibility: Visibility.GLOBAL },
      include: { tasks: { include: { progress: { where: { userId } } }, orderBy: { order: "asc" } } },
      orderBy: [{ level: "asc" }, { createdAt: "asc" }],
    }),
    effectiveSquadId
      ? prisma.sheet.findMany({
          where: { visibility: Visibility.SQUAD, squadId: effectiveSquadId },
          include: { tasks: { include: { progress: { where: { userId } } }, orderBy: { order: "asc" } } },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    // The trainee's real, synced Codeforces AC submissions — the single source of
    // truth for whether a CODEFORCES task is "solved". A task is NEVER manually
    // markable as done when it links to Codeforces; it flips automatically the
    // moment the matching problemId shows up here (synced by /api/handles on
    // link, and refreshed daily by the cron job).
    prisma.submission
      .findMany({
        where: { userId, platform: Platform.CODEFORCES },
        select: { problemId: true },
      })
      .then((rows) => new Set(rows.map((r) => r.problemId))),
  ]);

  const serialize = (sheets: typeof globalSheets, source: "GLOBAL" | "SQUAD") =>
    sheets.map((sheet) => ({
      id: sheet.id,
      title: sheet.title,
      source,
      tasks: sheet.tasks.map((task) => {
        if (task.platform === Platform.CODEFORCES) {
          const problemId = buildProblemIdFromUrl(task.problemUrl);
          return {
            id: task.id,
            title: task.title,
            problemUrl: task.problemUrl,
            platform: task.platform,
            rating: task.rating,
            // Auto-derived from real Codeforces submissions — solving it on CF is
            // what marks it done, not a manual click.
            isCompleted: problemId ? solvedCfProblemIds.has(problemId) : false,
            autoTracked: true,
          };
        }
        return {
          id: task.id,
          title: task.title,
          problemUrl: task.problemUrl,
          platform: task.platform,
          rating: task.rating,
          isCompleted: task.progress[0]?.isCompleted ?? false,
          autoTracked: false,
        };
      }),
    }));

  return NextResponse.json({
    global: serialize(globalSheets, "GLOBAL"),
    squad: serialize(squadSheets, "SQUAD"),
  });
}

const createSheetSchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  visibility: z.nativeEnum(Visibility),
  level: z.number().int().min(1).max(10).optional(),
  squadId: z.string().cuid().optional(),
  tasks: z
    .array(
      z.object({
        title: z.string().min(1),
        problemUrl: z.string().url(),
        platform: z.enum(["CODEFORCES", "VJUDGE", "INTERNAL"]),
        rating: z.number().int().optional(),
      })
    )
    .default([]),
});

// POST /api/sheets
// - visibility=GLOBAL  -> Admin only, must include `level`
// - visibility=SQUAD   -> Mentor only, must include `squadId` they own (or Admin)
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = createSheetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;

  if (data.visibility === Visibility.GLOBAL) {
    if (session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Only Admins can create GLOBAL roadmap sheets" }, { status: 403 });
    }
    if (data.level == null) {
      return NextResponse.json({ error: "`level` is required for GLOBAL sheets" }, { status: 400 });
    }
  } else {
    if (session.user.role !== Role.MENTOR && session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Only Mentors can create SQUAD sheets" }, { status: 403 });
    }
    if (!data.squadId) {
      return NextResponse.json({ error: "`squadId` is required for SQUAD sheets" }, { status: 400 });
    }
    if (session.user.role === Role.MENTOR) {
      const squad = await prisma.squad.findUnique({ where: { id: data.squadId } });
      if (!squad || squad.mentorId !== session.user.id) {
        return NextResponse.json({ error: "You can only create sheets for your own squad" }, { status: 403 });
      }
    }
  }

  for (const t of data.tasks) {
    if (t.platform === "CODEFORCES" && !buildProblemIdFromUrl(t.problemUrl)) {
      return NextResponse.json(
        {
          error: `Task "${t.title}" has an invalid Codeforces URL: "${t.problemUrl}". Please use a valid Codeforces problem URL (e.g. https://codeforces.com/problemset/problem/4/A).`,
        },
        { status: 400 }
      );
    }
  }

  const sheet = await prisma.sheet.create({
    data: {
      title: data.title,
      description: data.description,
      visibility: data.visibility,
      level: data.level,
      squadId: data.squadId,
      createdById: session.user.id,
      tasks: {
        create: data.tasks.map((t, index) => ({
          title: t.title,
          problemUrl: t.problemUrl,
          platform: t.platform,
          rating: t.rating,
          order: index,
        })),
      },
    },
    include: { tasks: true },
  });

  return NextResponse.json({ sheet }, { status: 201 });
}

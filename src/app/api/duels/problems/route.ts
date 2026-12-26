// src/app/api/duels/problems/route.ts
// Tells whoever sets up a duel how many problems fit, or whether their own list works.
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { duelFailure, tooManySetups } from "@/lib/duel-http";
import { countEligible, findProblem, loadProblems } from "@/lib/duel-problems";
import { parseProblemId } from "@/lib/duel-rules";
import { problemChoiceFields } from "@/lib/duel-settings";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({ ...problemChoiceFields, opponentId: z.string().min(1).nullish() });

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const wait = tooManySetups(session.user.id, "check", 40);
  if (wait) return wait;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { opponentId, ...choice } = parsed.data;
  const sinceYear = choice.sinceYear ?? null;
  try {
    const players = await prisma.user.findMany({
      where: { id: { in: [session.user.id, opponentId ?? ""] }, isVerified: true, cfHandle: { not: null } },
      select: { cfHandle: true },
    });
    const source = await loadProblems(sinceYear, players.map((p) => p.cfHandle as string), true);
    if (!choice.customProblems.length) {
      return NextResponse.json({ matching: countEligible({ ...choice, sinceYear }, source) });
    }
    const problems = choice.customProblems.map((text) => {
      const id = parseProblemId(text) as string;
      const found = findProblem(source.pool, id);
      return { id, name: found?.name ?? null, rating: found?.rating ?? null, solved: source.solved.some((s) => s.has(id)) };
    });
    return NextResponse.json({ problems });
  } catch (err) {
    return duelFailure(err);
  }
}

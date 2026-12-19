// src/app/api/duels/[id]/accept/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  fetchCfProblemset,
  fetchUserSolvedProblemIds,
  pickDuelProblems,
  type DuelModeKey,
} from "@/lib/duels";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  context: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;
  const duelId = context.params.id;

  try {
    const [me, duel] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, cfHandle: true, isVerified: true },
      }),
      prisma.duel.findUnique({
        where: { id: duelId },
        include: {
          challenger: { select: { id: true, cfHandle: true, isVerified: true } },
        },
      }),
    ]);

    if (!me?.isVerified || !me.cfHandle) {
      return NextResponse.json(
        { error: "Verify your Codeforces handle in Settings before accepting a duel." },
        { status: 403 }
      );
    }
    if (!duel) {
      return NextResponse.json({ error: "Duel not found." }, { status: 404 });
    }
    if (duel.status !== "WAITING") {
      return NextResponse.json({ error: "This duel is no longer open." }, { status: 409 });
    }
    if (duel.challengerId === userId) {
      return NextResponse.json({ error: "You cannot accept your own duel." }, { status: 400 });
    }
    if (duel.opponentId && duel.opponentId !== userId) {
      return NextResponse.json(
        { error: "This challenge was sent to a specific trainee." },
        { status: 403 }
      );
    }
    if (!duel.challenger.cfHandle) {
      return NextResponse.json(
        { error: "Challenger no longer has a verified Codeforces handle." },
        { status: 400 }
      );
    }

    const busy = await prisma.duel.findFirst({
      where: {
        id: { not: duelId },
        status: "ACTIVE",
        OR: [{ challengerId: userId }, { opponentId: userId }],
      },
      select: { id: true },
    });
    if (busy) {
      return NextResponse.json(
        { error: "Finish your active duel before accepting another." },
        { status: 409 }
      );
    }

    // Fetch real Codeforces problemset & both players' solved history
    const [pool, challengerSolved, opponentSolved] = await Promise.all([
      fetchCfProblemset(),
      fetchUserSolvedProblemIds(duel.challenger.cfHandle),
      fetchUserSolvedProblemIds(me.cfHandle),
    ]);

    const combinedSolved = new Set<string>([...challengerSolved, ...opponentSolved]);
    const picked = pickDuelProblems(pool, combinedSolved, {
      mode: duel.mode as DuelModeKey,
      problemCount: duel.problemCount,
      ratingMin: duel.ratingMin,
      ratingMax: duel.ratingMax,
      tags: duel.tags,
    });

    if (picked.length === 0) {
      const tagHint = duel.tags.length > 0 ? ` with tags [${duel.tags.join(", ")}]` : "";
      return NextResponse.json(
        {
          error: `Not enough unsolved Codeforces problems (${duel.problemCount} needed) in ${duel.ratingMin}–${duel.ratingMax}${tagHint} for both handles. Try widening the rating range or clearing tags.`,
        },
        { status: 422 }
      );
    }

    const startedAt = new Date();
    const endsAt = new Date(startedAt.getTime() + duel.durationMinutes * 60_000);

    const updated = await prisma.$transaction(async (tx) => {
      // Atomic guard: ensure still WAITING
      const claim = await tx.duel.updateMany({
        where: { id: duelId, status: "WAITING" },
        data: {
          opponentId: userId,
          status: "ACTIVE",
          startedAt,
          endsAt,
        },
      });
      if (claim.count === 0) {
        return null;
      }

      await tx.duelProblem.createMany({
        data: picked.map((p) => ({
          duelId,
          order: p.order,
          points: p.points,
          contestId: p.contestId,
          index: p.index,
          problemId: p.problemId,
          name: p.name,
          rating: p.rating,
          problemUrl: p.problemUrl,
        })),
      });

      return tx.duel.findUnique({
        where: { id: duelId },
        include: {
          challenger: {
            select: { id: true, username: true, name: true, cfHandle: true, cfRating: true, titleColor: true },
          },
          opponent: {
            select: { id: true, username: true, name: true, cfHandle: true, cfRating: true, titleColor: true },
          },
          problems: { orderBy: { order: "asc" } },
        },
      });
    });

    if (!updated) {
      return NextResponse.json({ error: "Duel was already accepted or cancelled." }, { status: 409 });
    }

    return NextResponse.json({ duel: updated });
  } catch (err) {
    console.error("[POST /api/duels/[id]/accept] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not start duel." },
      { status: 502 }
    );
  }
}

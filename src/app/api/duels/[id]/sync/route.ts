// src/app/api/duels/[id]/sync/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  evaluateDuelVerdicts,
  fetchRecentUserSubmissions,
  type DuelModeKey,
} from "@/lib/duels";
import { holdPlayers } from "@/lib/duel-store";
import { awardDuelXp } from "@/lib/xp-engine";
import { computeDuelElo } from "@/lib/duel-rank";

export const dynamic = "force-dynamic";

const SYNC_COOLDOWN_MS = 8_000;

export async function POST(
  _req: Request,
  context: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const duelId = context.params.id;

  try {
    const duel = await prisma.duel.findUnique({
      where: { id: duelId },
      include: {
        challenger: { select: { id: true, username: true, cfHandle: true, duelRating: true, duelMaxRating: true } },
        opponent: { select: { id: true, username: true, cfHandle: true, duelRating: true, duelMaxRating: true } },
        problems: { orderBy: { order: "asc" } },
      },
    });

    if (!duel) {
      return NextResponse.json({ error: "Duel not found." }, { status: 404 });
    }
    if (duel.status !== "ACTIVE" || !duel.opponent || !duel.startedAt || !duel.endsAt) {
      return NextResponse.json({ duel, synced: false });
    }

    const now = new Date();
    if (
      duel.lastSyncedAt &&
      now.getTime() - duel.lastSyncedAt.getTime() < SYNC_COOLDOWN_MS &&
      now.getTime() < duel.endsAt.getTime()
    ) {
      const waitSec = Math.ceil(
        (SYNC_COOLDOWN_MS - (now.getTime() - duel.lastSyncedAt.getTime())) / 1000
      );
      return NextResponse.json(
        { error: `Wait ${waitSec}s before checking Codeforces again.`, retryAfterSec: waitSec },
        { status: 429 }
      );
    }

    if (!duel.challenger.cfHandle || !duel.opponent.cfHandle) {
      return NextResponse.json(
        { error: "Both players must have linked Codeforces handles." },
        { status: 400 }
      );
    }

    const [challengerSubs, opponentSubs] = await Promise.all([
      fetchRecentUserSubmissions(duel.challenger.cfHandle, 40),
      fetchRecentUserSubmissions(duel.opponent.cfHandle, 40),
    ]);

    const evaluation = evaluateDuelVerdicts({
      mode: duel.mode as DuelModeKey,
      challengerId: duel.challengerId,
      opponentId: duel.opponent.id,
      startedAt: duel.startedAt,
      endsAt: duel.endsAt,
      problems: duel.problems.map((p) => ({
        id: p.id,
        problemId: p.problemId,
        points: p.points,
        solvedById: p.solvedById,
        solvedAt: p.solvedAt,
        challengerAttempts: p.challengerAttempts,
        opponentAttempts: p.opponentAttempts,
      })),
      challengerSubs,
      opponentSubs,
      now,
    });

    const opponent = duel.opponent;
    const updated = await prisma.$transaction(async (tx) => {
      // Both players' pages ask at the bell. The duel is settled once, from the ratings
      // as they stand now, and never after somebody cancelled it.
      await holdPlayers(tx, [duel.challengerId, opponent.id]);
      const current = await tx.duel.findUnique({
        where: { id: duelId },
        select: {
          status: true,
          challenger: { select: { duelRating: true, duelMaxRating: true } },
          opponent: { select: { duelRating: true, duelMaxRating: true } },
        },
      });
      if (current?.status !== "ACTIVE" || !current.opponent) return null;

      for (const solved of evaluation.newlySolved) {
        await tx.duelProblem.updateMany({
          where: { id: solved.problemRowId, solvedById: null },
          data: {
            solvedById: solved.solvedById,
            solvedAt: solved.solvedAt,
          },
        });
      }

      for (const att of evaluation.problemAttempts) {
        await tx.duelProblem.update({
          where: { id: att.problemRowId },
          data: {
            challengerAttempts: att.challengerAttempts,
            opponentAttempts: att.opponentAttempts,
          },
        });
      }

      const eloOutcome =
        evaluation.completed
          ? computeDuelElo({
              challengerRating: current.challenger.duelRating,
              opponentRating: current.opponent.duelRating,
              outcome:
                evaluation.winnerId === duel.challengerId
                  ? 1
                  : evaluation.winnerId === opponent.id
                    ? 0
                    : 0.5,
            })
          : null;

      if (eloOutcome) {
        await tx.user.update({
          where: { id: duel.challengerId },
          data: {
            duelRating: eloOutcome.challengerAfter,
            duelMaxRating: Math.max(
              current.challenger.duelMaxRating ?? 0,
              eloOutcome.challengerAfter
            ),
          },
        });
        await tx.user.update({
          where: { id: opponent.id },
          data: {
            duelRating: eloOutcome.opponentAfter,
            duelMaxRating: Math.max(
              current.opponent.duelMaxRating ?? 0,
              eloOutcome.opponentAfter
            ),
          },
        });
      }

      return tx.duel.update({
        where: { id: duelId },
        data: {
          challengerScore: evaluation.challengerScore,
          opponentScore: evaluation.opponentScore,
          lastSyncedAt: now,
          ...(evaluation.completed
            ? {
                status: "COMPLETED",
                winnerId: evaluation.winnerId,
                completedAt: now,
                ...(eloOutcome
                  ? {
                      challengerDelta: eloOutcome.challengerDelta,
                      opponentDelta: eloOutcome.opponentDelta,
                    }
                  : {}),
              }
            : {}),
        },
        include: {
          challenger: {
            select: {
              id: true,
              username: true,
              name: true,
              cfHandle: true,
              cfRating: true,
              duelRating: true,
              titleColor: true,
            },
          },
          opponent: {
            select: {
              id: true,
              username: true,
              name: true,
              cfHandle: true,
              cfRating: true,
              duelRating: true,
              titleColor: true,
            },
          },
          winner: {
            select: { id: true, username: true, name: true, cfHandle: true },
          },
          problems: { orderBy: { order: "asc" } },
        },
      });
    });

    if (!updated) return NextResponse.json({ duel, synced: false });

    // Award capped XP via src/lib/xp-engine.ts when the duel completes
    let xpSummary: { challenger?: unknown; opponent?: unknown } | undefined;
    if (evaluation.completed && duel.opponent) {
      const [cXp, oXp] = await Promise.all([
        awardDuelXp({
          userId: duel.challengerId,
          opponentId: duel.opponent.id,
          opponentLabel: duel.opponent.username,
          duelId: duel.id,
          won: evaluation.winnerId === duel.challengerId,
          mode: duel.mode as DuelModeKey,
        }),
        awardDuelXp({
          userId: duel.opponent.id,
          opponentId: duel.challengerId,
          opponentLabel: duel.challenger.username,
          duelId: duel.id,
          won: evaluation.winnerId === duel.opponent.id,
          mode: duel.mode as DuelModeKey,
        }),
      ]);
      xpSummary = { challenger: cXp, opponent: oXp };
    }

    return NextResponse.json({
      duel: updated,
      newlySolvedCount: evaluation.newlySolved.length,
      completed: evaluation.completed,
      xpSummary,
    });
  } catch (err) {
    console.error("[POST /api/duels/[id]/sync] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not check Codeforces verdicts." },
      { status: 502 }
    );
  }
}

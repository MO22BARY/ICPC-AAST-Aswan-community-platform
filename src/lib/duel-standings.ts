// src/lib/duel-standings.ts
// The part of the arena that only changes when a duel ends: who plays here, everybody's
// record, and the last results.
import { prisma } from "@/lib/prisma";
import { DUEL_INCLUDE, presentDuel } from "@/lib/duel-store";
import { keepStandings } from "@/lib/standings-cache";

const RECENT_DUELS = 20;

/** When the latest duel ended, or null before the first one. */
export async function lastFinishedDuel(): Promise<number | null> {
  const last = await prisma.duel.aggregate({ where: { status: "COMPLETED" }, _max: { completedAt: true } });
  return last._max.completedAt?.getTime() ?? null;
}

interface DuelRecord {
  userId: string;
  wins: number;
  losses: number;
  draws: number;
}

async function readDuelStandings(lastFinished: number | null) {
  const [players, recentDuels, records] = await Promise.all([
    prisma.user.findMany({
      where: { isVerified: true, cfHandle: { not: null } },
      select: {
        id: true,
        username: true,
        name: true,
        cfHandle: true,
        cfRating: true,
        cfRank: true,
        duelRating: true,
        duelMaxRating: true,
        titleColor: true,
        squad: { select: { name: true } },
      },
      orderBy: [{ cfRating: { sort: "desc", nulls: "last" } }, { totalXp: "desc" }],
      take: 500,
    }),
    prisma.duel.findMany({
      where: { status: "COMPLETED" },
      orderBy: { createdAt: "desc" },
      take: RECENT_DUELS,
      include: DUEL_INCLUDE,
    }),
    prisma.$queryRaw<DuelRecord[]>`
      SELECT player AS "userId",
        COUNT(*) FILTER (WHERE "winnerId" = player)::int AS wins,
        COUNT(*) FILTER (WHERE "winnerId" <> player)::int AS losses,
        COUNT(*) FILTER (WHERE "winnerId" IS NULL)::int AS draws
      FROM "Duel" CROSS JOIN LATERAL (VALUES ("challengerId"), ("opponentId")) AS side(player)
      WHERE status = 'COMPLETED' AND player IS NOT NULL
      GROUP BY player`,
  ]);

  return {
    lastFinished,
    players: players.map(({ squad, cfHandle, ...player }) => ({ ...player, cfHandle: cfHandle!, group: squad?.name ?? null })),
    records: Object.fromEntries(records.map(({ userId, ...record }) => [userId, record])),
    // A finished duel looks the same to everybody.
    recentDuels: recentDuels.map((duel) => presentDuel(duel, "")),
  };
}

const keptDuelStandings = keepStandings("duel-standings-1", readDuelStandings);

/** Kept per latest result, so a page that saw a duel end never gets the table from before it. */
export const getDuelStandings = async () => keptDuelStandings(await lastFinishedDuel());

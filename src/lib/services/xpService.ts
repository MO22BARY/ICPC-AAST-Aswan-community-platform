// src/lib/services/xpService.ts
// Per-user XP breakdown, aggregated straight from the XpTransaction ledger.
//
// The scoreboard and the admin dashboard both used to print hardcoded zeros for
// every category while the ledger already held the real numbers. These buckets
// come from the same rows that drive `totalXp`, so the breakdown always sums
// back to the displayed total.

import { Prisma, XpType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface XpBuckets {
  totalXp: number;
  attendanceXp: number;
  sheetsXp: number;
  contestsXp: number;
  dailyPuzzleXp: number;
  learningHubXp: number;
  /** Handle verification and manual adjustments — real XP, no dashboard category. */
  otherXp: number;
  contestsJoined: number;
  sheetsCompleted: number;
  puzzlesSolved: number;
  materialsChecked: number;
}

type XpSumColumn = keyof XpBuckets;

const BUCKET_BY_TYPE: Partial<Record<XpType, XpSumColumn>> = {
  ATTENDANCE_SESSION: "attendanceXp",
  ATTENDANCE_BOOTCAMP: "attendanceXp",
  SHEET_REGULAR: "sheetsXp",
  SHEET_CHALLENGE: "sheetsXp",
  SHEET_COMPLETION: "sheetsXp",
  CONTEST_PARTICIPATION: "contestsXp",
  CONTEST_SOLVE: "contestsXp",
  CONTEST_UPSOLVE: "contestsXp",
  CONTEST_FIRST_SOLVE: "contestsXp",
  CONTEST_PODIUM_1: "contestsXp",
  CONTEST_PODIUM_2: "contestsXp",
  CONTEST_PODIUM_3: "contestsXp",
  DAILY_PUZZLE: "dailyPuzzleXp",
  LEARNING_MATERIAL: "learningHubXp",
  HANDLE_VERIFIED: "otherXp",
  MANUAL_ADJUSTMENT: "otherXp",
};

const COUNTER_BY_TYPE: Partial<Record<XpType, XpSumColumn>> = {
  // SHEET_COMPLETION is awarded exactly once per sheet, so its row count is the
  // number of sheets this trainee finished.
  SHEET_COMPLETION: "sheetsCompleted",
  CONTEST_PARTICIPATION: "contestsJoined",
  // PuzzleSolve / MaterialSolve are not written by the award paths, so the
  // ledger row count is the only truthful source for these two counters.
  DAILY_PUZZLE: "puzzlesSolved",
  LEARNING_MATERIAL: "materialsChecked",
};

function emptyBuckets(): XpBuckets {
  return {
    totalXp: 0,
    attendanceXp: 0,
    sheetsXp: 0,
    contestsXp: 0,
    dailyPuzzleXp: 0,
    learningHubXp: 0,
    otherXp: 0,
    contestsJoined: 0,
    sheetsCompleted: 0,
    puzzlesSolved: 0,
    materialsChecked: 0,
  };
}

/**
 * One grouped ledger query for the whole community. Returns a Map so callers
 * merge buckets per user without N+1 round-trips. Pass `createdAtFilter` to
 * scope the breakdown to a season (e.g. Winter Camp vs Previous Scoreboard).
 */
export async function getXpBucketsByUser(
  createdAtFilter?: Prisma.DateTimeFilter
): Promise<Map<string, XpBuckets>> {
  const rows = await prisma.xpTransaction.groupBy({
    by: ["userId", "type"],
    where: createdAtFilter ? { createdAt: createdAtFilter } : undefined,
    _sum: { amount: true },
    _count: { _all: true },
  });

  const bucketsByUser = new Map<string, XpBuckets>();

  for (const row of rows) {
    let buckets = bucketsByUser.get(row.userId);
    if (!buckets) {
      buckets = emptyBuckets();
      bucketsByUser.set(row.userId, buckets);
    }

    const amount = row._sum.amount ?? 0;
    buckets.totalXp += amount;

    const sumColumn = BUCKET_BY_TYPE[row.type];
    if (sumColumn) buckets[sumColumn] += amount;

    const countColumn = COUNTER_BY_TYPE[row.type];
    if (countColumn) buckets[countColumn] += row._count._all;
  }

  return bucketsByUser;
}

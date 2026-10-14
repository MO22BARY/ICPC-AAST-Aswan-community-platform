// src/lib/xp-engine.ts
// ICPC AAST Aswan Master Plan — XP Ledger Engine & Business Logic (Option A)

import { prisma } from "@/lib/prisma";

export const XP_CONFIG = {
  ATTENDANCE_SESSION: 30,
  ATTENDANCE_BOOTCAMP: 50,
  ATTENDANCE_ACTIVE: 5,
  SHEET_REGULAR: 10,
  SHEET_CHALLENGE: 20,
  SHEET_COMPLETION: 50,
  CONTEST_PARTICIPATION: 40,
  CONTEST_SOLVE: 15,
  CONTEST_UPSOLVE: 10,
  CONTEST_FIRST_SOLVE: 5,
  CONTEST_PODIUM_1: 100,
  CONTEST_PODIUM_2: 75,
  CONTEST_PODIUM_3: 50,
  DAILY_PUZZLE_MIN: 10,
  DAILY_PUZZLE_MAX: 20,
  LEARNING_HUB_CHECKIN: 15,
} as const;

export type XpEventType =
  | "ATTENDANCE_SESSION"
  | "ATTENDANCE_BOOTCAMP"
  | "ATTENDANCE_ACTIVE"
  | "SHEET_REGULAR"
  | "SHEET_CHALLENGE"
  | "SHEET_COMPLETION"
  | "CONTEST_PARTICIPATION"
  | "CONTEST_SOLVE"
  | "CONTEST_UPSOLVE"
  | "CONTEST_FIRST_SOLVE"
  | "CONTEST_PODIUM_1"
  | "CONTEST_PODIUM_2"
  | "CONTEST_PODIUM_3"
  | "DAILY_PUZZLE"
  | "LEARNING_MATERIAL"
  | "MANUAL_ADJUSTMENT";

export interface CreateXpTransactionInput {
  userId: string;
  amount: number;
  type: XpEventType;
  reason: string;
}

/**
 * Execute an atomic XP transaction for a user using Ledger Pattern.
 * Guarantees that:
 * 1. An immutable record is created in XpTransaction.
 * 2. User's totalXp is updated atomically.
 * 3. User's totalXp can never drop below 0 (Math.max(0, newTotal)).
 */
export async function executeXpTransaction({
  userId,
  amount,
  type,
  reason,
}: CreateXpTransactionInput) {
  // NOTE: errors intentionally propagate to the caller. An earlier version of
  // this function caught every failure and returned a fabricated success
  // payload, which made routes report “+XP awarded” when nothing was written.
  return await prisma.$transaction(async (tx) => {
    // 1. Fetch current user
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, totalXp: true },
    });

    if (!user) {
      throw new Error(`User not found: ${userId}`);
    }

    // 2. Prevent negative total XP (tolerate a missing/NaN total in the
    //    no-database sandbox store rather than persisting NaN).
    const currentXp = Number.isFinite(user.totalXp) ? user.totalXp : 0;
    const newTotalXp = Math.max(0, currentXp + amount);

    // 3. Create immutable ledger entry
    const transaction = await tx.xpTransaction.create({
      data: {
        userId,
        amount,
        type: type as any,
        reason,
      },
    });

    // 4. Update user total XP
    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: { totalXp: newTotalXp },
      select: { id: true, totalXp: true, name: true, cfHandle: true },
    });

    return {
      transaction,
      user: updatedUser,
    };
  });
}

/**
 * Returns the ledger row for a previous award matching `key`, or null.
 * Used to make XP awards idempotent (one award per user per key).
 */
async function findExistingAward(userId: string, type: XpEventType, key: string) {
  if (!key) return null;
  return await prisma.xpTransaction.findFirst({
    where: {
      userId,
      type: type as any,
      amount: { gt: 0 },
      reason: { contains: key },
    },
    select: { id: true },
  });
}

/**
 * Instructor Attendance Processing:
 * Updates attendance status for a session.
 * Automatically adds +30 XP (or +50 for bootcamp, +5 for active) on new attendance,
 * and atomically deducts the points if marked absent (Rollback).
 * Idempotent per (user, session): re-submitting the same session never
 * re-awards the positive XP.
 */
export async function processSessionAttendance({
  sessionId,
  sessionTitle,
  userId,
  present,
  activeInSession = false,
  isBootcamp = false,
}: {
  sessionId: string;
  sessionTitle: string;
  userId: string;
  present: boolean;
  activeInSession?: boolean;
  isBootcamp?: boolean;
}) {
  return processSessionAttendanceBatch({
    sessionId,
    sessionTitle,
    isBootcamp,
    records: [{ userId, present, activeInSession }],
  }).then((result) => result[0]);
}

type AttendanceRecordInput = {
  userId: string;
  present: boolean;
  activeInSession?: boolean;
};

/**
 * Persist a complete attendance update in one transaction. The XP delta is
 * derived from the previous attendance row, so retries and toggles are safe:
 * the same state produces a zero delta and never creates another award.
 */
export async function processSessionAttendanceBatch({
  sessionId,
  sessionTitle,
  records,
  isBootcamp = false,
}: {
  sessionId: string;
  sessionTitle: string;
  records: AttendanceRecordInput[];
  isBootcamp?: boolean;
}) {
  const baseAmount = isBootcamp
    ? XP_CONFIG.ATTENDANCE_BOOTCAMP
    : XP_CONFIG.ATTENDANCE_SESSION;

  return prisma.$transaction(
    async (tx) => {
      const results = [];
      for (const record of records) {
        const activeInSession = record.activeInSession === true && record.present;
        const previous = await tx.attendance.findUnique({
          where: { sessionId_userId: { sessionId, userId: record.userId } },
        });
        const previousReward =
          (previous?.present ? baseAmount : 0) +
          (previous?.activeInSession ? XP_CONFIG.ATTENDANCE_ACTIVE : 0);
        const nextReward =
          (record.present ? baseAmount : 0) +
          (activeInSession ? XP_CONFIG.ATTENDANCE_ACTIVE : 0);
        const delta = nextReward - previousReward;

        const attendance = await tx.attendance.upsert({
          where: { sessionId_userId: { sessionId, userId: record.userId } },
          create: {
            sessionId,
            userId: record.userId,
            present: record.present,
            activeInSession,
          },
          update: { present: record.present, activeInSession },
        });

        let transaction = null;
        if (delta !== 0) {
          const type = delta > 0
            ? (isBootcamp ? "ATTENDANCE_BOOTCAMP" : "ATTENDANCE_SESSION")
            : "MANUAL_ADJUSTMENT";
          const direction = delta > 0 ? "Awarded" : "Reversed";
          transaction = await tx.xpTransaction.create({
            data: {
              userId: record.userId,
              amount: delta,
              type,
              reason: `${direction} attendance for ${sessionTitle} [${sessionId}] (${delta > 0 ? "+" : ""}${delta} XP)`,
            },
          });
          const user = await tx.user.findUnique({
            where: { id: record.userId },
            select: { totalXp: true },
          });
          if (!user) throw new Error(`User not found: ${record.userId}`);
          await tx.user.update({
            where: { id: record.userId },
            data: { totalXp: Math.max(0, (user.totalXp ?? 0) + delta) },
          });
        }
        results.push({ attendance, transaction, delta });
      }
      return results;
    },
    { isolationLevel: "Serializable" }
  );
}

/**
 * Private Sheet Problem Solving:
 * Option (A): Rewards solving weekly private sheet problems.
 * - Regular problem: +10 XP
 * - Challenge problem: +20 XP
 * - When all problems are completed: awards +50 XP Sheet Completion Bonus once.
 */
export async function processSheetProblemSolve({
  userId,
  sheetId,
  sheetTitle,
  problemId,
  problemName,
  isChallenge = false,
  totalProblemsInSheet,
  currentSolvedCount,
  alreadyAwardedCompletion = false,
}: {
  userId: string;
  sheetId: string;
  sheetTitle: string;
  problemId: string;
  problemName: string;
  isChallenge?: boolean;
  totalProblemsInSheet: number;
  currentSolvedCount: number;
  alreadyAwardedCompletion?: boolean;
}) {
  const amount = isChallenge
    ? XP_CONFIG.SHEET_CHALLENGE
    : XP_CONFIG.SHEET_REGULAR;
  const type = isChallenge ? "SHEET_CHALLENGE" : "SHEET_REGULAR";

  // 1. Award Problem Solve XP
  const problemResult = await executeXpTransaction({
    userId,
    amount,
    type,
    reason: `Solved Sheet Problem: [${problemId}] ${problemName} in "${sheetTitle}" (+${amount} XP)`,
  });

  // 2. Check if Sheet is 100% completed
  let completionResult = null;
  const newSolvedCount = currentSolvedCount + 1;

  if (newSolvedCount >= totalProblemsInSheet && !alreadyAwardedCompletion) {
    completionResult = await executeXpTransaction({
      userId,
      amount: XP_CONFIG.SHEET_COMPLETION,
      type: "SHEET_COMPLETION",
      reason: `Sheet Completion Bonus: 100% finished "${sheetTitle}" (${totalProblemsInSheet}/${totalProblemsInSheet}) (+50 XP)`,
    });
  }

  return {
    problemResult,
    completionResult,
    isSheetCompleted: newSolvedCount >= totalProblemsInSheet,
  };
}

/**
 * Contest Performance & Upsolving:
 * Option (A): Separate performance context
 * - Participation: +40 XP
 * - Solve during contest: +15 XP
 * - First AC on problem: +5 XP
 * - Upsolving after contest: +10 XP (if not solved in contest)
 * - Podium: 1st (+100 XP), 2nd (+75 XP), 3rd (+50 XP)
 */
export async function processContestSolve({
  userId,
  contestTitle,
  problemIndex,
  isDuringContest,
  isFirstSolve = false,
}: {
  userId: string;
  contestTitle: string;
  problemIndex: string;
  isDuringContest: boolean;
  isFirstSolve?: boolean;
}) {
  if (isDuringContest) {
    const baseReward = XP_CONFIG.CONTEST_SOLVE;
    const bonus = isFirstSolve ? XP_CONFIG.CONTEST_FIRST_SOLVE : 0;
    const total = baseReward + bonus;

    return await executeXpTransaction({
      userId,
      amount: total,
      type: isFirstSolve ? "CONTEST_FIRST_SOLVE" : "CONTEST_SOLVE",
      reason: `Contest Solve: Problem ${problemIndex} in ${contestTitle} (+${baseReward} XP${
        isFirstSolve ? " +5 XP First Solve Bonus" : ""
      })`,
    });
  } else {
    // Upsolving within 7 days
    return await executeXpTransaction({
      userId,
      amount: XP_CONFIG.CONTEST_UPSOLVE,
      type: "CONTEST_UPSOLVE",
      reason: `Upsolve: Problem ${problemIndex} in ${contestTitle} (+${XP_CONFIG.CONTEST_UPSOLVE} XP)`,
    });
  }
}

/**
 * Daily Challenge Solve:
 * Awards +10 to +20 XP upon the first successful solve of the daily challenge.
 * `idempotencyKey` (e.g. "puz_today @ 2026-10-04") is embedded in the ledger
 * reason so the same solve can never be awarded twice.
 */
export async function processDailyPuzzleSolve({
  userId,
  puzzleTitle,
  date,
  xpReward = XP_CONFIG.DAILY_PUZZLE_MIN + 5,
  idempotencyKey = "",
}: {
  userId: string;
  puzzleTitle: string;
  date: string;
  xpReward?: number;
  idempotencyKey?: string;
}) {
  const alreadyAwarded = await findExistingAward(userId, "DAILY_PUZZLE", idempotencyKey);
  if (alreadyAwarded) {
    return { alreadyAwarded: true, transaction: alreadyAwarded };
  }
  return await executeXpTransaction({
    userId,
    amount: xpReward,
    type: "DAILY_PUZZLE",
    reason: `Daily Challenge Solved: "${puzzleTitle}" for ${date} (+${xpReward} XP)${
      idempotencyKey ? ` [${idempotencyKey}]` : ""
    }`,
  });
}

/**
 * Learning Hub Check-in MCQ:
 * Awards +15 XP upon correctly answering the verification question.
 * `idempotencyKey` (e.g. the materialId) makes the award once-per-material.
 */
export async function processLearningHubCheckIn({
  userId,
  level,
  week,
  topic,
  xpReward = XP_CONFIG.LEARNING_HUB_CHECKIN,
  idempotencyKey = "",
}: {
  userId: string;
  level: number;
  week: number;
  topic: string;
  xpReward?: number;
  idempotencyKey?: string;
}) {
  const alreadyAwarded = await findExistingAward(userId, "LEARNING_MATERIAL", idempotencyKey);
  if (alreadyAwarded) {
    return { alreadyAwarded: true, transaction: alreadyAwarded };
  }
  return await executeXpTransaction({
    userId,
    amount: xpReward,
    type: "LEARNING_MATERIAL",
    reason: `Learning Hub: Level ${level} Week ${week} (${topic}) Check-in Verified (+${xpReward} XP)${
      idempotencyKey ? ` [${idempotencyKey}]` : ""
    }`,
  });
}

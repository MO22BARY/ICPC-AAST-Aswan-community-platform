// src/lib/xp-engine.ts
// ICPC AAST Aswan Master Plan — XP Ledger Engine & Business Logic (Option A)

import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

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
  | "HANDLE_VERIFIED"
  | "MANUAL_ADJUSTMENT";

export interface CreateXpTransactionInput {
  userId: string;
  amount: number;
  type: XpEventType;
  reason: string;
}

/**
 * Apply an XP delta atomically with `increment` (never read-modify-write),
 * so concurrent awards for the same user can never clobber each other.
 * Clamps the resulting total to >= 0 after the fact.
 */
async function applyXpDelta(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number
) {
  const updated = await tx.user.update({
    where: { id: userId },
    data: { totalXp: { increment: amount } },
    select: { id: true, totalXp: true, name: true, cfHandle: true },
  });
  if (updated.totalXp < 0) {
    return tx.user.update({
      where: { id: userId },
      data: { totalXp: 0 },
      select: { id: true, totalXp: true, name: true, cfHandle: true },
    });
  }
  return updated;
}

/**
 * Ledger write inside an existing transaction: creates the immutable row and
 * applies the atomic increment. Errors propagate; an unknown user makes the
 * update throw P2025 so the caller's transaction rolls back.
 */
async function executeXpTransactionTx(
  tx: Prisma.TransactionClient,
  { userId, amount, type, reason }: CreateXpTransactionInput
) {
  const transaction = await tx.xpTransaction.create({
    data: {
      userId,
      amount,
      type: type as any,
      reason,
    },
  });

  const user = await applyXpDelta(tx, userId, amount);

  return { transaction, user };
}

/**
 * Execute an atomic XP transaction for a user using Ledger Pattern.
 * Guarantees that:
 * 1. An immutable record is created in XpTransaction.
 * 2. User's totalXp is updated atomically (SQL-level increment).
 * 3. User's totalXp can never drop below 0.
 */
export async function executeXpTransaction(input: CreateXpTransactionInput) {
  // NOTE: errors intentionally propagate to the caller. An earlier version of
  // this function caught every failure and returned a fabricated success
  // payload, which made routes report “+XP awarded” when nothing was written.
  return await prisma.$transaction((tx) => executeXpTransactionTx(tx, input));
}

/**
 * Returns the ledger row for a previous award matching `key`, or null.
 * Used to make XP awards idempotent (one award per user per key).
 * Pass an array of `types` to match any of several event types, or omit it
 * to match on the reason key alone.
 */
async function findExistingAward(
  tx: Prisma.TransactionClient,
  userId: string,
  key: string,
  types?: XpEventType | XpEventType[]
) {
  if (!key) return null;
  const type = Array.isArray(types) ? { in: types } : types;
  return tx.xpTransaction.findFirst({
    where: {
      userId,
      ...(type ? { type: type as any } : {}),
      amount: { gt: 0 },
      reason: { contains: key },
    },
    select: { id: true },
  });
}

/**
 * Instructor Attendance Processing:
 * Persist a complete attendance update in one transaction. The XP delta is
 * derived from the previous attendance row, so retries and toggles are safe:
 * the same state produces a zero delta and never creates another award.
 * Base attendance and active-participation are separate ledger rows with
 * their own XP types (ATTENDANCE_SESSION/ATTENDANCE_BOOTCAMP vs ATTENDANCE_ACTIVE).
 * `isBootcamp` must come from the persisted session record, never the client.
 */
type AttendanceRecordInput = {
  userId: string;
  present: boolean;
  activeInSession?: boolean;
};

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

        const baseDelta = (record.present ? baseAmount : 0) - (previous?.present ? baseAmount : 0);
        const activeDelta =
          (activeInSession ? XP_CONFIG.ATTENDANCE_ACTIVE : 0) -
          (previous?.activeInSession ? XP_CONFIG.ATTENDANCE_ACTIVE : 0);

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

        const components: { delta: number; type: XpEventType; label: string }[] = [
          {
            delta: baseDelta,
            type:
              baseDelta > 0
                ? isBootcamp
                  ? "ATTENDANCE_BOOTCAMP"
                  : "ATTENDANCE_SESSION"
                : "MANUAL_ADJUSTMENT",
            label: "attendance",
          },
          {
            delta: activeDelta,
            type: activeDelta > 0 ? "ATTENDANCE_ACTIVE" : "MANUAL_ADJUSTMENT",
            label: "active participation",
          },
        ];

        const transactions = [];
        for (const component of components) {
          if (component.delta === 0) continue;
          const direction = component.delta > 0 ? "Awarded" : "Reversed";
          const transaction = await tx.xpTransaction.create({
            data: {
              userId: record.userId,
              amount: component.delta,
              type: component.type as any,
              reason: `${direction} ${component.label} for ${sessionTitle} [${sessionId}] (${component.delta > 0 ? "+" : ""}${component.delta} XP)`,
            },
          });
          await applyXpDelta(tx, record.userId, component.delta);
          transactions.push(transaction);
        }
        results.push({ attendance, transactions, delta: baseDelta + activeDelta });
      }
      return results;
    },
    { isolationLevel: "Serializable" }
  );
}

/**
 * Sheet Problem Solving — transaction-scoped, idempotent by stable keys
 * embedded in the ledger reason:
 * - Problem: `sheet:${sheetId} problem:${problemId}` (one award ever)
 * - Completion: `sheet:${sheetId}` (one +50 bonus ever per sheet)
 * Option (A): Regular problem +10 XP, challenge +20 XP, 100% sheet +50 XP.
 * Safe to call inside a larger transaction (e.g. alongside the submission
 * insert) so a crash can never leave a recorded solve without its XP.
 */
export interface SheetProblemSolveInput {
  userId: string;
  sheetId: string;
  sheetTitle: string;
  problemId: string;
  problemName: string;
  isChallenge?: boolean;
  totalProblemsInSheet: number;
  currentSolvedCount: number;
}

export async function awardSheetProblemSolveTx(
  tx: Prisma.TransactionClient,
  {
    userId,
    sheetId,
    sheetTitle,
    problemId,
    problemName,
    isChallenge = false,
    totalProblemsInSheet,
    currentSolvedCount,
  }: SheetProblemSolveInput
) {
  const amount = isChallenge
    ? XP_CONFIG.SHEET_CHALLENGE
    : XP_CONFIG.SHEET_REGULAR;
  const type = isChallenge ? "SHEET_CHALLENGE" : "SHEET_REGULAR";
  const problemKey = `sheet:${sheetId} problem:${problemId}`;

  // 1. Award Problem Solve XP (skip if this exact sheet+problem was ever awarded).
  // Matching the bracketed key avoids prefix collisions between sheet IDs.
  let problemResult = null;
  const alreadyAwardedProblem = await findExistingAward(tx, userId, `[${problemKey}]`);
  if (!alreadyAwardedProblem) {
    problemResult = await executeXpTransactionTx(tx, {
      userId,
      amount,
      type,
      reason: `Solved Sheet Problem: [${problemId}] ${problemName} in "${sheetTitle}" (+${amount} XP) [${problemKey}]`,
    });
  }

  // 2. Check if Sheet is 100% completed
  let completionResult = null;
  const newSolvedCount = currentSolvedCount + 1;

  if (newSolvedCount >= totalProblemsInSheet) {
    const completionKey = `sheet:${sheetId}`;
    const alreadyAwardedCompletion = await findExistingAward(
      tx,
      userId,
      `[${completionKey}]`,
      "SHEET_COMPLETION"
    );
    if (!alreadyAwardedCompletion) {
      completionResult = await executeXpTransactionTx(tx, {
        userId,
        amount: XP_CONFIG.SHEET_COMPLETION,
        type: "SHEET_COMPLETION",
        reason: `Sheet Completion Bonus: 100% finished "${sheetTitle}" (${totalProblemsInSheet}/${totalProblemsInSheet}) (+${XP_CONFIG.SHEET_COMPLETION} XP) [${completionKey}]`,
      });
    }
  }

  return {
    problemResult,
    completionResult,
    isSheetCompleted: newSolvedCount >= totalProblemsInSheet,
  };
}

/**
 * Standalone (non-tx) wrapper around awardSheetProblemSolveTx for callers
 * that don't already hold a transaction.
 */
export async function processSheetProblemSolve(input: SheetProblemSolveInput) {
  return prisma.$transaction((tx) => awardSheetProblemSolveTx(tx, input));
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
  const alreadyAwarded = await findExistingAward(prisma, userId, idempotencyKey, "DAILY_PUZZLE");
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
  const alreadyAwarded = await findExistingAward(prisma, userId, idempotencyKey, "LEARNING_MATERIAL");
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

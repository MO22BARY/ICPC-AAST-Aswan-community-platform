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
      type,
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
      ...(type ? { type } : {}),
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
              type: component.type,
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
 * - Codeforces problem: `sheet:${sheetId} problem:${problemId}` (one award ever)
 * - Manually ticked task: `sheet:${sheetId} task:${taskId}` (delta-tracked, so an
 *   untick reverses the award and a tick/untick/tick cycle can never farm XP)
 * - Completion: `sheet:${sheetId}` (one +50 bonus ever per sheet)
 * Option (A): Regular problem +10 XP, challenge +20 XP, 100% sheet +50 XP.
 * Safe to call inside a larger transaction (e.g. alongside the submission
 * insert) so a crash can never leave a recorded solve without its XP.
 */
export interface SheetProgressContext {
  userId: string;
  sheetId: string;
  sheetTitle: string;
  totalProblemsInSheet: number;
  /** Solved problems in the sheet INCLUDING the one being awarded right now. */
  solvedProblemsInSheet: number;
}

export interface SheetProblemSolveInput extends SheetProgressContext {
  problemId: string;
  problemName: string;
  isChallenge?: boolean;
}

export interface SheetTaskProgressInput extends SheetProgressContext {
  taskId: string;
  taskTitle: string;
  isChallenge?: boolean;
  isCompleted: boolean;
}

const SHEET_SOLVE_TYPES: XpEventType[] = ["SHEET_REGULAR", "SHEET_CHALLENGE"];

/** Challenge tasks pay 20 XP instead of 10 — marked by title, both in AR and EN. */
export function isChallengeTask(title: string): boolean {
  return /challenge|تحدي/i.test(title);
}

function sheetXpFor(isChallenge: boolean) {
  return {
    amount: isChallenge ? XP_CONFIG.SHEET_CHALLENGE : XP_CONFIG.SHEET_REGULAR,
    type: (isChallenge ? "SHEET_CHALLENGE" : "SHEET_REGULAR") as XpEventType,
  };
}

/**
 * Net XP already paid for one idempotency key. Sums both signs because manual
 * toggles write negative rows: the sum, not the presence of a row, is the truth.
 */
async function sumAwardsForKey(
  tx: Prisma.TransactionClient,
  userId: string,
  key: string,
  types: XpEventType[]
) {
  const rows = await tx.xpTransaction.findMany({
    where: { userId, type: { in: types }, reason: { contains: key } },
    select: { amount: true },
  });
  return rows.reduce((total, row) => total + row.amount, 0);
}

/**
 * Awards the one-time +50 bonus once a sheet reaches 100%. Safe to call for
 * every sheet that contains a problem: the `[sheet:${sheetId}]` key makes it a
 * no-op after the first award.
 */
export async function awardSheetCompletionBonusTx(
  tx: Prisma.TransactionClient,
  { userId, sheetId, sheetTitle, totalProblemsInSheet, solvedProblemsInSheet }: SheetProgressContext
) {
  if (totalProblemsInSheet === 0 || solvedProblemsInSheet < totalProblemsInSheet) return null;

  const completionKey = `[sheet:${sheetId}]`;
  const alreadyAwardedCompletion = await findExistingAward(tx, userId, completionKey, "SHEET_COMPLETION");
  if (alreadyAwardedCompletion) return null;

  return executeXpTransactionTx(tx, {
    userId,
    amount: XP_CONFIG.SHEET_COMPLETION,
    type: "SHEET_COMPLETION",
    reason: `Sheet Completion Bonus: 100% finished "${sheetTitle}" (${solvedProblemsInSheet}/${totalProblemsInSheet}) (+${XP_CONFIG.SHEET_COMPLETION} XP) ${completionKey}`,
  });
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
    solvedProblemsInSheet,
  }: SheetProblemSolveInput
) {
  const { amount, type } = sheetXpFor(isChallenge);
  // Bracketed key: a bare `sheet:${sheetId}` prefix would also match other sheets.
  const problemKey = `[sheet:${sheetId} problem:${problemId}]`;

  let problemResult = null;
  const alreadyAwardedProblem = await findExistingAward(tx, userId, problemKey, type);
  if (!alreadyAwardedProblem) {
    problemResult = await executeXpTransactionTx(tx, {
      userId,
      amount,
      type,
      reason: `Solved Sheet Problem: [${problemId}] ${problemName} in "${sheetTitle}" (+${amount} XP) ${problemKey}`,
    });
  }

  const completionResult = await awardSheetCompletionBonusTx(tx, {
    userId,
    sheetId,
    sheetTitle,
    totalProblemsInSheet,
    solvedProblemsInSheet,
  });

  return {
    problemResult,
    completionResult,
    isSheetCompleted: solvedProblemsInSheet >= totalProblemsInSheet,
  };
}

/**
 * Manually ticked task (VJUDGE / INTERNAL — anything Codeforces can't confirm).
 * Writes the difference between what the tick should be worth and what the
 * ledger already paid for this task key, so retries are free and un-ticking
 * takes the XP back instead of leaving it farmable.
 */
export async function awardSheetTaskProgressTx(
  tx: Prisma.TransactionClient,
  {
    userId,
    sheetId,
    sheetTitle,
    taskId,
    taskTitle,
    isChallenge = false,
    isCompleted,
    totalProblemsInSheet,
    solvedProblemsInSheet,
  }: SheetTaskProgressInput
) {
  const { amount, type } = sheetXpFor(isChallenge);
  const taskKey = `[sheet:${sheetId} task:${taskId}]`;

  const awardedSoFar = await sumAwardsForKey(tx, userId, taskKey, SHEET_SOLVE_TYPES);
  const delta = (isCompleted ? amount : 0) - awardedSoFar;

  let progressResult = null;
  if (delta !== 0) {
    progressResult = await executeXpTransactionTx(tx, {
      userId,
      amount: delta,
      type,
      reason: `${delta > 0 ? "Solved Sheet Task" : "Reversed Sheet Task"}: "${taskTitle}" in "${sheetTitle}" (${delta > 0 ? "+" : ""}${delta} XP) ${taskKey}`,
    });
  }

  const completionResult = await awardSheetCompletionBonusTx(tx, {
    userId,
    sheetId,
    sheetTitle,
    totalProblemsInSheet,
    solvedProblemsInSheet,
  });

  return {
    progressResult,
    completionResult,
    isSheetCompleted: solvedProblemsInSheet >= totalProblemsInSheet,
  };
}

/**
 * Standalone (non-tx) wrapper around awardSheetProblemSolveTx for callers
 * that don't already hold a transaction.
 */
export async function processSheetProblemSolve(input: SheetProblemSolveInput) {
  return prisma.$transaction((tx) => awardSheetProblemSolveTx(tx, input));
}

/** Standalone wrapper for the manual task-toggle path. */
export async function processSheetTaskProgress(input: SheetTaskProgressInput) {
  return prisma.$transaction((tx) => awardSheetTaskProgressTx(tx, input));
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

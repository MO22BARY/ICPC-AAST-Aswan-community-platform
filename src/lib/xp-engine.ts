// src/lib/xp-engine.ts
// ICPC AAST Aswan Master Plan — XP Ledger Engine & Business Logic (Option A)

import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { cairoDateString, labDayRangeUtc } from "@/lib/server-time";

export const XP_CONFIG = {
  ATTENDANCE_SESSION: 30,
  ATTENDANCE_BOOTCAMP: 50,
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
  DUEL_WIN: 15,
  DUEL_PARTICIPATION: 5,
  DUEL_MAX_REWARDED_PER_DAY: 2,
} as const;

export type XpEventType =
  | "ATTENDANCE_SESSION"
  | "ATTENDANCE_BOOTCAMP"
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
  | "DUEL_WIN"
  | "DUEL_PARTICIPATION"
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
 * Persist an attendance update as a series of small Serializable transactions.
 * The XP delta is derived from the previous attendance row, so retries and
 * toggles are safe: the same state produces a zero delta and never creates
 * another award. Attendance pays one flat tier (+30, or +50 for a bootcamp).
 * `isBootcamp` must come from the persisted session record, never the client.
 */
type AttendanceRecordInput = {
  userId: string;
  present: boolean;
};

export interface AttendanceRecordResult {
  userId: string;
  delta: number;
}

export interface AttendanceBatchOutcome {
  saved: AttendanceRecordResult[];
  failed: { userId: string; error: string }[];
}

/**
 * A whole-class save used to be one Serializable transaction over ~200 rows:
 * the first write conflict aborted everything and the admin got one generic
 * error with nothing written. 25 rows keeps the lock window short, and only
 * the chunk that failed is reported back instead of the whole group.
 */
const ATTENDANCE_CHUNK_SIZE = 25;
const ATTENDANCE_MAX_ATTEMPTS = 3;
/**
 * Prisma kills an interactive transaction at its 5s default and every later
 * query then throws "Transaction not found" — which is NOT a write conflict,
 * so the retry below never runs and the chunk is lost. A chunk is now a handful
 * of batched statements (measured 1.5s for 25 records on Neon), so this ceiling
 * only has to absorb one slow round trip.
 */
const ATTENDANCE_CHUNK_TIMEOUT_MS = 15_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Postgres 40001 (serialization failure) and 40P01 (deadlock) both surface as
 * P2034. A unique violation (P2002) means a concurrent save inserted one of
 * this chunk's attendance rows first — re-deriving the chunk from the stored
 * rows is exactly as safe as retrying a serialization failure, so both retry.
 */
function isRetryableChunkFailure(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2034" || error.code === "P2002")
  );
}

async function saveAttendanceChunk(
  sessionId: string,
  sessionTitle: string,
  baseAmount: number,
  isBootcamp: boolean,
  records: AttendanceRecordInput[]
): Promise<AttendanceRecordResult[]> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTENDANCE_MAX_ATTEMPTS; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          // One read for the whole chunk, then every write as a batched
          // statement: 25 records used to cost ~100 sequential round trips.
          const userIds: string[] = [];
          const lastRecordByUser = new Map<string, AttendanceRecordInput>();
          const firstIndexByUser = new Map<string, number>();
          records.forEach((record, index) => {
            if (!lastRecordByUser.has(record.userId)) {
              userIds.push(record.userId);
              firstIndexByUser.set(record.userId, index);
            }
            lastRecordByUser.set(record.userId, record);
          });
          const prior = await tx.attendance.findMany({
            where: { sessionId, userId: { in: userIds } },
            select: { userId: true, present: true },
          });
          const priorPresent = new Map(prior.map((row) => [row.userId, row.present]));

          const toCreate: Prisma.AttendanceCreateManyInput[] = [];
          const toMark: string[] = [];
          const toUnmark: string[] = [];
          const awards: Prisma.XpTransactionCreateManyInput[] = [];
          const usersByDelta = new Map<number, string[]>();
          const deltaByUser = new Map<string, number>();

          for (const userId of userIds) {
            // The last record for a trainee wins, and the delta is still derived
            // from the stored row, so a repeat save pays nothing twice.
            const present = lastRecordByUser.get(userId)!.present;
            const hadRow = priorPresent.has(userId);
            const wasPresent = priorPresent.get(userId) === true;
            const delta = (present ? baseAmount : 0) - (wasPresent ? baseAmount : 0);
            deltaByUser.set(userId, delta);

            if (!hadRow) toCreate.push({ sessionId, userId, present });
            else if (present !== wasPresent) (present ? toMark : toUnmark).push(userId);

            if (delta !== 0) {
              awards.push({
                userId,
                amount: delta,
                type: isBootcamp ? "ATTENDANCE_BOOTCAMP" : "ATTENDANCE_SESSION",
                reason: `${delta > 0 ? "Awarded" : "Reversed"} attendance for ${sessionTitle} [${sessionId}] (${
                  delta > 0 ? "+" : ""
                }${delta} XP)`,
              });
              usersByDelta.set(delta, [...(usersByDelta.get(delta) ?? []), userId]);
            }
          }

          // No skipDuplicates: losing a race to a concurrent insert must raise
          // P2002 so this chunk re-derives its deltas instead of awarding twice.
          if (toCreate.length) await tx.attendance.createMany({ data: toCreate });
          if (toMark.length)
            await tx.attendance.updateMany({
              where: { sessionId, userId: { in: toMark } },
              data: { present: true },
            });
          if (toUnmark.length)
            await tx.attendance.updateMany({
              where: { sessionId, userId: { in: toUnmark } },
              data: { present: false },
            });

          if (awards.length) {
            await tx.xpTransaction.createMany({ data: awards });
            // One increment per distinct delta covers the whole chunk — the
            // SQL-level `increment` never reads the row first, so concurrent
            // awards for the same trainee cannot clobber each other.
            for (const [delta, affected] of usersByDelta) {
              await tx.user.updateMany({
                where: { id: { in: affected } },
                data: { totalXp: { increment: delta } },
              });
            }
            const takenBack = [...usersByDelta.entries()]
              .filter(([delta]) => delta < 0)
              .flatMap(([, affected]) => affected);
            if (takenBack.length)
              await tx.user.updateMany({
                where: { id: { in: takenBack }, totalXp: { lt: 0 } },
                data: { totalXp: 0 },
              });
          }

          return records.map((record, index) => ({
            userId: record.userId,
            // Only the first entry for a trainee carries the delta, so callers
            // that sum these (the room commit) never double-count one save.
            delta:
              firstIndexByUser.get(record.userId) === index
                ? deltaByUser.get(record.userId) ?? 0
                : 0,
          }));
        },
        { isolationLevel: "Serializable", timeout: ATTENDANCE_CHUNK_TIMEOUT_MS }
      );
    } catch (error) {
      if (!isRetryableChunkFailure(error)) throw error;
      lastError = error;
      // Re-running a chunk that may in fact have committed is safe: every
      // record is re-derived from the persisted attendance row, so a
      // committed chunk yields delta 0 and writes no second ledger row.
      if (attempt < ATTENDANCE_MAX_ATTEMPTS) await sleep(100 * attempt);
    }
  }
  throw lastError;
}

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
}): Promise<AttendanceBatchOutcome> {
  const baseAmount = isBootcamp
    ? XP_CONFIG.ATTENDANCE_BOOTCAMP
    : XP_CONFIG.ATTENDANCE_SESSION;

  const saved: AttendanceRecordResult[] = [];
  const failed: { userId: string; error: string }[] = [];

  for (let start = 0; start < records.length; start += ATTENDANCE_CHUNK_SIZE) {
    const chunk = records.slice(start, start + ATTENDANCE_CHUNK_SIZE);
    try {
      saved.push(
        ...(await saveAttendanceChunk(
          sessionId,
          sessionTitle,
          baseAmount,
          isBootcamp,
          chunk
        ))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(
        "[ATTENDANCE_CHUNK_FAILED]",
        sessionId,
        `${chunk.length} record(s)`,
        message
      );
      for (const record of chunk) {
        failed.push({ userId: record.userId, error: message });
      }
    }
  }

  return { saved, failed };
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
  return prisma.$transaction(
    async (tx) => {
      const alreadyAwarded = await findExistingAward(tx, userId, idempotencyKey, "DAILY_PUZZLE");
      if (alreadyAwarded) {
        return { alreadyAwarded: true, transaction: alreadyAwarded };
      }
      return executeXpTransactionTx(tx, {
        userId,
        amount: xpReward,
        type: "DAILY_PUZZLE",
        reason: `Daily Challenge Solved: "${puzzleTitle}" for ${date} (+${xpReward} XP)${
          idempotencyKey ? ` [${idempotencyKey}]` : ""
        }`,
      });
    },
    { isolationLevel: "Serializable" }
  );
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
  return prisma.$transaction(
    async (tx) => {
      const alreadyAwarded = await findExistingAward(tx, userId, idempotencyKey, "LEARNING_MATERIAL");
      if (alreadyAwarded) {
        return { alreadyAwarded: true, transaction: alreadyAwarded };
      }
      return executeXpTransactionTx(tx, {
        userId,
        amount: xpReward,
        type: "LEARNING_MATERIAL",
        reason: `Learning Hub: Level ${level} Week ${week} (${topic}) Check-in Verified (+${xpReward} XP)${
          idempotencyKey ? ` [${idempotencyKey}]` : ""
        }`,
      });
    },
    { isolationLevel: "Serializable" }
  );
}

/**
 * Handle Verification Bonus (+20 XP, strictly once per account, ever).
 * Runs inside a Serializable transaction so concurrent confirms cannot double-pay.
 */
export async function awardHandleVerifiedOnce(userId: string, handle: string) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.xpTransaction.findFirst({
        where: { userId, type: "HANDLE_VERIFIED", amount: { gt: 0 } },
        select: { id: true },
      });
      if (existing) {
        return { alreadyAwarded: true as const, transaction: existing };
      }
      const result = await executeXpTransactionTx(tx, {
        userId,
        amount: 20,
        type: "HANDLE_VERIFIED",
        reason: `Codeforces Handle Verified: @${handle} (+20 XP)`,
      });
      return { alreadyAwarded: false as const, ...result };
    },
    { isolationLevel: "Serializable" }
  );
}

/**
 * 1v1 Codeforces Duel XP Award:
 * - Winner receives +15 XP (`DUEL_WIN`), non-winner receives +5 XP (`DUEL_PARTICIPATION`).
 * - Strictly capped at `XP_CONFIG.DUEL_MAX_REWARDED_PER_DAY` (2) rewarded duels per Cairo lab day.
 * - Anti-farming cooldown: cannot earn duel XP twice against the same opponent on the same Cairo lab day.
 * - Idempotent per `(userId, duelId)` inside a Serializable transaction.
 */
export async function awardDuelXp({
  userId,
  opponentId,
  opponentLabel,
  duelId,
  won,
  mode,
}: {
  userId: string;
  opponentId: string;
  opponentLabel: string;
  duelId: string;
  won: boolean;
  mode: "SPRINT" | "LOCKOUT";
}) {
  const type: XpEventType = won ? "DUEL_WIN" : "DUEL_PARTICIPATION";
  const amount = won ? XP_CONFIG.DUEL_WIN : XP_CONFIG.DUEL_PARTICIPATION;
  const { start, end } = labDayRangeUtc(cairoDateString());
  const duelTag = `[duel:${duelId}]`;
  const oppTag = `[opp:${opponentId}]`;

  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.xpTransaction.findFirst({
        where: {
          userId,
          type: { in: ["DUEL_WIN", "DUEL_PARTICIPATION"] },
          reason: { contains: duelTag },
        },
        select: { id: true },
      });
      if (existing) {
        return { awarded: false as const, reason: "already_awarded" as const };
      }

      const todaysDuelRewards = await tx.xpTransaction.findMany({
        where: {
          userId,
          type: { in: ["DUEL_WIN", "DUEL_PARTICIPATION"] },
          createdAt: { gte: start, lt: end },
        },
        select: { id: true, reason: true },
      });

      if (todaysDuelRewards.length >= XP_CONFIG.DUEL_MAX_REWARDED_PER_DAY) {
        return { awarded: false as const, reason: "daily_cap" as const };
      }

      if (todaysDuelRewards.some((r) => r.reason.includes(oppTag))) {
        return { awarded: false as const, reason: "opponent_cooldown" as const };
      }

      const modeLabel = mode === "LOCKOUT" ? "Lockout" : "Sprint";
      const result = await executeXpTransactionTx(tx, {
        userId,
        amount,
        type,
        reason: won
          ? `1v1 ${modeLabel} Duel Victory vs @${opponentLabel} (+${amount} XP) ${duelTag} ${oppTag}`
          : `1v1 ${modeLabel} Duel Completed vs @${opponentLabel} (+${amount} XP) ${duelTag} ${oppTag}`,
      });
      return { awarded: true as const, amount, ...result };
    },
    { isolationLevel: "Serializable" }
  );
}

/**
 * Award Community Contest XP once per contest when it ends:
 * - Top 3 (who solved >= 1 problem): +20 XP
 * - Other participants who solved >= 1 problem: +10 XP
 * Idempotent per [contest:id] ledger tag so re-running never double-pays.
 */
export async function awardContestXp({
  contestId,
  contestTitle,
  standings,
}: {
  contestId: string;
  contestTitle: string;
  standings: { userId: string; rank: number; solvedCount: number }[];
}) {
  const contestTag = `[contest:${contestId}]`;
  const eligible = standings.filter((s) => s.solvedCount >= 1);
  if (eligible.length === 0) return { awardedCount: 0 };

  let awardedCount = 0;
  for (const row of eligible) {
    const isPodium = row.rank >= 1 && row.rank <= 3;
    const amount = isPodium ? 20 : 10;
    const type: XpEventType =
      row.rank === 1
        ? "CONTEST_PODIUM_1"
        : row.rank === 2
          ? "CONTEST_PODIUM_2"
          : row.rank === 3
            ? "CONTEST_PODIUM_3"
            : "CONTEST_PARTICIPATION";

    const res = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.xpTransaction.findFirst({
          where: {
            userId: row.userId,
            reason: { contains: contestTag },
          },
          select: { id: true },
        });
        if (existing) return false;

        await executeXpTransactionTx(tx, {
          userId: row.userId,
          amount,
          type,
          reason: isPodium
            ? `Contest Top #${row.rank} in "${contestTitle}" (+${amount} XP) ${contestTag}`
            : `Contest Solve in "${contestTitle}" (+${amount} XP) ${contestTag}`,
        });
        return true;
      },
      { isolationLevel: "Serializable" }
    );
    if (res) awardedCount++;
  }

  return { awardedCount };
}

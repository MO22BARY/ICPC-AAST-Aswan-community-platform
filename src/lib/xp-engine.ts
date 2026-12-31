// src/lib/xp-engine.ts
// Master Plan — XP Ledger Engine & Business Logic (Option A)

import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { DUEL_RULES, type DuelRulesKey } from "@/lib/duel-rules";
import { type AttendanceRecordInput } from "@/lib/attendance-records";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { cairoDateString, labDayRangeUtc } from "@/lib/server-time";

export const XP_CONFIG = {
  ATTENDANCE_SESSION: 30,
  ATTENDANCE_BOOTCAMP: 50,
  SHEET_REGULAR: 10,
  SHEET_CHALLENGE: 20,
  SHEET_COMPLETION: 50,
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
  /** For a sheet or material from before the camp: see `XpTransaction.pastSeason`. */
  pastSeason?: boolean;
}

/**
 * Apply an XP delta atomically with `increment` (never read-modify-write),
 * so concurrent awards for the same user can never clobber each other.
 * Clamps the resulting total to >= 0 after the fact; `applied` is what really moved.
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
    const user = await tx.user.update({
      where: { id: userId },
      data: { totalXp: 0 },
      select: { id: true, totalXp: true, name: true, cfHandle: true },
    });
    return { user, applied: amount - updated.totalXp };
  }
  return { user: updated, applied: amount };
}

/**
 * Ledger write inside an existing transaction: creates the immutable row and
 * applies the atomic increment. Errors propagate; an unknown user makes the
 * update throw P2025 so the caller's transaction rolls back.
 */
async function executeXpTransactionTx(
  tx: Prisma.TransactionClient,
  { userId, amount, type, reason, pastSeason = false }: CreateXpTransactionInput
) {
  const { user, applied } = await applyXpDelta(tx, userId, amount);

  // The ledger holds what moved, so its sum stays the balance.
  const transaction = await tx.xpTransaction.create({
    data: {
      userId,
      amount: applied,
      type,
      reason,
      pastSeason,
    },
  });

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
 * Runs one award of this member at a time: a second click waits, then sees the first one's row.
 * The lock is the member's own, so a whole hall answering in the same second never collides.
 */
function oneAwardAtATime<T>(userId: string, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`xp:${userId}`}))`;
    return work(tx);
  });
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
          const awarded: string[] = [];
          const takenBack: string[] = [];
          const deltaByUser = new Map<string, number>();

          for (const userId of userIds) {
            // The last record for a trainee wins, and the change is still derived
            // from the stored row, so a repeat save pays nothing twice.
            const wasPresent = priorPresent.get(userId) === true;
            // A name nobody touched keeps its row, and is noted as absent if it has none yet.
            const present = lastRecordByUser.get(userId)!.present ?? wasPresent;
            if (!priorPresent.has(userId)) toCreate.push({ sessionId, userId, present });
            else if (present !== wasPresent) (present ? toMark : toUnmark).push(userId);
            if (present !== wasPresent) (present ? awarded : takenBack).push(userId);
          }
          const type = isBootcamp ? "ATTENDANCE_BOOTCAMP" : "ATTENDANCE_SESSION";
          const reasonFor = (delta: number) =>
            `${delta > 0 ? "Awarded" : "Reversed"} attendance for ${sessionTitle} [${sessionId}] (${
              delta > 0 ? "+" : ""
            }${delta} XP)`;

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

          if (awarded.length) {
            await tx.xpTransaction.createMany({
              data: awarded.map((userId) => ({ userId, amount: baseAmount, type, reason: reasonFor(baseAmount) })),
            });
            // One increment covers the whole chunk — the SQL-level `increment` never
            // reads the row first, so concurrent awards cannot clobber each other.
            await tx.user.updateMany({
              where: { id: { in: awarded } },
              data: { totalXp: { increment: baseAmount } },
            });
            for (const userId of awarded) deltaByUser.set(userId, baseAmount);
          }
          // One by one: a balance stops at zero, and the ledger has to say what really moved.
          for (const userId of takenBack) {
            const { transaction } = await executeXpTransactionTx(tx, {
              userId,
              amount: -baseAmount,
              type,
              reason: reasonFor(-baseAmount),
            });
            deltaByUser.set(userId, transaction.amount);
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
        failed.push({ userId: record.userId, error: "Please save again." });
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
 * Each award answers with the XP it paid.
 */
interface SheetAward {
  userId: string;
  sheetId: string;
  sheetTitle: string;
  /** Whether the sheet is one of the camp's. */
  camp: boolean;
  isChallenge?: boolean;
}

export interface SheetProblemSolveInput extends SheetAward {
  problemId: string;
  problemName: string;
}

export interface SheetTaskProgressInput extends SheetAward {
  taskId: string;
  taskTitle: string;
  isCompleted: boolean;
}

const SHEET_SOLVE_TYPES: XpEventType[] = ["SHEET_REGULAR", "SHEET_CHALLENGE"];

/** A sheet moved into the camp or out of it takes the XP it already paid along. */
export async function moveSheetXpTx(tx: Prisma.TransactionClient, sheetId: string, camp: boolean) {
  await tx.xpTransaction.updateMany({
    where: { type: { in: [...SHEET_SOLVE_TYPES, "SHEET_COMPLETION"] }, reason: { contains: `[sheet:${sheetId}` } },
    data: { pastSeason: !camp },
  });
}

/** The same for a material. */
export async function moveMaterialXpTx(tx: Prisma.TransactionClient, materialId: string, camp: boolean) {
  await tx.xpTransaction.updateMany({
    where: { type: "LEARNING_MATERIAL", reason: { contains: `[${materialId}]` } },
    data: { pastSeason: !camp },
  });
}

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
 * Pays the one-time +50 for each of these sheets the member has finished. What is finished is
 * read here, from the recorded solves and ticks, so it never matters which came last or by which
 * road, and a sheet made only of problems solved long ago is paid too. The member's row is held
 * first: of two coaches ticking the last two tasks at once, the second one sees a finished sheet.
 */
export async function awardFinishedSheetsTx(
  tx: Prisma.TransactionClient,
  userId: string,
  sheetIds: string[]
): Promise<number> {
  // NO KEY: a tick beside us already holds this row through its foreign key, and a full lock would
  // have each wait for the other.
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
  const paid = await tx.xpTransaction.findMany({
    where: { userId, type: "SHEET_COMPLETION" },
    select: { reason: true },
  });
  const unpaid = sheetIds.filter((id) => !paid.some((row) => row.reason.includes(`[sheet:${id}]`)));
  if (!unpaid.length) return 0;

  const sheets = await tx.sheet.findMany({
    where: { id: { in: unpaid } },
    select: {
      id: true,
      title: true,
      camp: true,
      tasks: {
        select: {
          platform: true,
          problemUrl: true,
          progress: { where: { userId, isCompleted: true }, select: { id: true } },
        },
      },
    },
  });
  const solves = await tx.submission.findMany({
    where: { userId, platform: "CODEFORCES" },
    select: { problemId: true },
  });
  const solved = new Set(solves.map((row) => row.problemId));

  let xpPaid = 0;
  for (const { id, title, camp, tasks } of sheets) {
    const done = tasks.flatMap((task) => {
      if (task.platform !== "CODEFORCES") return [task.progress.length > 0];
      // A Codeforces link nobody can read is neither synced nor ticked, so it holds nothing back.
      const problemId = buildProblemIdFromUrl(task.problemUrl);
      return problemId ? [solved.has(problemId)] : [];
    });
    if (!done.length || done.includes(false)) continue;

    const { transaction } = await executeXpTransactionTx(tx, {
      userId,
      amount: XP_CONFIG.SHEET_COMPLETION,
      type: "SHEET_COMPLETION",
      reason: `Sheet Completion Bonus: 100% finished "${title}" (${done.length}/${done.length}) (+${XP_CONFIG.SHEET_COMPLETION} XP) [sheet:${id}]`,
      pastSeason: !camp,
    });
    xpPaid += transaction.amount;
  }
  return xpPaid;
}

export async function awardSheetProblemSolveTx(
  tx: Prisma.TransactionClient,
  { userId, sheetId, sheetTitle, camp, problemId, problemName, isChallenge = false }: SheetProblemSolveInput
): Promise<number> {
  const { amount, type } = sheetXpFor(isChallenge);
  // Bracketed key: a bare `sheet:${sheetId}` prefix would also match other sheets.
  const problemKey = `[sheet:${sheetId} problem:${problemId}]`;
  if (await findExistingAward(tx, userId, problemKey, type)) return 0;

  const { transaction } = await executeXpTransactionTx(tx, {
    userId,
    amount,
    type,
    reason: `Solved Sheet Problem: [${problemId}] ${problemName} in "${sheetTitle}" (+${amount} XP) ${problemKey}`,
    pastSeason: !camp,
  });
  return transaction.amount;
}

/**
 * Ticks (or un-ticks) a task Codeforces can't confirm (VJUDGE / INTERNAL) and settles its XP.
 * Writes the difference between what the tick should be worth and what the
 * ledger already paid for this task key, so retries are free and un-ticking
 * takes the XP back instead of leaving it farmable.
 */
export async function markSheetTaskTx(
  tx: Prisma.TransactionClient,
  { userId, sheetId, sheetTitle, camp, taskId, taskTitle, isChallenge = false, isCompleted }: SheetTaskProgressInput
): Promise<number> {
  // First, so that two presses at once take turns here and the second finds the XP paid.
  const tick = { isCompleted, completedAt: isCompleted ? new Date() : null };
  await tx.taskProgress.upsert({
    where: { userId_taskId: { userId, taskId } },
    update: tick,
    create: { userId, taskId, ...tick },
  });

  const { amount, type } = sheetXpFor(isChallenge);
  const taskKey = `[sheet:${sheetId} task:${taskId}]`;

  const awardedSoFar = await sumAwardsForKey(tx, userId, taskKey, SHEET_SOLVE_TYPES);
  const delta = (isCompleted ? amount : 0) - awardedSoFar;
  if (delta === 0) return 0;

  const { transaction } = await executeXpTransactionTx(tx, {
    userId,
    amount: delta,
    type,
    reason: `${delta > 0 ? "Solved Sheet Task" : "Reversed Sheet Task"}: "${taskTitle}" in "${sheetTitle}" (${delta > 0 ? "+" : ""}${delta} XP) ${taskKey}`,
    pastSeason: !camp,
  });
  return transaction.amount;
}

/** What a daily puzzle pays now: its own XP inside the allowed band, and half of it after a wrong answer. */
export function dailyPuzzleXp(xpReward: number, missed: boolean): number {
  const full = Math.min(Math.max(xpReward, XP_CONFIG.DAILY_PUZZLE_MIN), XP_CONFIG.DAILY_PUZZLE_MAX);
  return missed ? Math.ceil(full / 2) : full;
}

export type PuzzleAnswer =
  | { outcome: "wrong"; xpNow: number }
  | { outcome: "solved"; xpAwarded: number }
  | { outcome: "already_solved" };

/**
 * One answer to the daily puzzle. A solve pays once; a wrong answer before it halves the pay.
 * A member's answers are taken one at a time, so sending every option at the same moment is
 * worth no more than guessing them one after the other.
 */
export async function answerDailyPuzzle(
  userId: string,
  puzzle: { id: string; date: string; title: string; correctAnswer: string; xpReward: number },
  option: string
): Promise<PuzzleAnswer> {
  const isCorrect = option.trim() === puzzle.correctAnswer.trim();
  const mine = { puzzleId_userId: { puzzleId: puzzle.id, userId } };

  return oneAwardAtATime<PuzzleAnswer>(userId, async (tx) => {
    const key = `${puzzle.id} @ ${puzzle.date}`;
    const paid = await findExistingAward(tx, userId, key, "DAILY_PUZZLE");
    if (!isCorrect) {
      if (!paid) {
        await tx.puzzleMiss.createMany({ data: { puzzleId: puzzle.id, userId }, skipDuplicates: true });
      }
      return { outcome: "wrong", xpNow: dailyPuzzleXp(puzzle.xpReward, true) };
    }

    // The solve row is what the page reads after a reload.
    await tx.puzzleSolve.createMany({ data: { puzzleId: puzzle.id, userId }, skipDuplicates: true });
    if (paid) return { outcome: "already_solved" };

    const missed = (await tx.puzzleMiss.findUnique({ where: mine, select: { id: true } })) !== null;
    const amount = dailyPuzzleXp(puzzle.xpReward, missed);
    await executeXpTransactionTx(tx, {
      userId,
      amount,
      type: "DAILY_PUZZLE",
      reason: `Daily Challenge Solved: "${puzzle.title}" for ${puzzle.date} (+${amount} XP) [${key}]`,
    });
    return { outcome: "solved", xpAwarded: amount };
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
  camp,
  xpReward = XP_CONFIG.LEARNING_HUB_CHECKIN,
  idempotencyKey = "",
}: {
  userId: string;
  level: number;
  week: number;
  topic: string;
  /** Whether the material is one of the camp's. */
  camp: boolean;
  xpReward?: number;
  idempotencyKey?: string;
}) {
  return oneAwardAtATime(userId, async (tx) => {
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
      pastSeason: !camp,
    });
  });
}

/**
 * Handle Verification Bonus (+20 XP, strictly once per account, ever).
 * Awards of a member run one at a time, so concurrent confirms cannot double-pay.
 */
export async function awardHandleVerifiedOnce(userId: string, handle: string) {
  return oneAwardAtATime(userId, async (tx) => {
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
  });
}

/**
 * 1v1 Codeforces Duel XP Award:
 * - Winner receives +15 XP (`DUEL_WIN`), non-winner receives +5 XP (`DUEL_PARTICIPATION`).
 * - Strictly capped at `XP_CONFIG.DUEL_MAX_REWARDED_PER_DAY` (2) rewarded duels per Cairo lab day.
 * - Anti-farming cooldown: cannot earn duel XP twice against the same opponent on the same Cairo lab day.
 * - Idempotent per `(userId, duelId)`: awards of a member run one at a time.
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
  mode: DuelRulesKey;
}) {
  const type: XpEventType = won ? "DUEL_WIN" : "DUEL_PARTICIPATION";
  const amount = won ? XP_CONFIG.DUEL_WIN : XP_CONFIG.DUEL_PARTICIPATION;
  const { start, end } = labDayRangeUtc(cairoDateString());
  const duelTag = `[duel:${duelId}]`;
  const oppTag = `[opp:${opponentId}]`;

  return oneAwardAtATime(userId, async (tx) => {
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

    const modeLabel = DUEL_RULES[mode].label;
    const result = await executeXpTransactionTx(tx, {
      userId,
      amount,
      type,
      reason: won
        ? `1v1 ${modeLabel} Duel Victory vs @${opponentLabel} (+${amount} XP) ${duelTag} ${oppTag}`
        : `1v1 ${modeLabel} Duel Completed vs @${opponentLabel} (+${amount} XP) ${duelTag} ${oppTag}`,
    });
    return { awarded: true as const, amount, ...result };
  });
}

// src/lib/syncSubmissions.ts
// Shared logic for pulling a Codeforces handle's accepted submissions into
// our database. Used by BOTH:
//   1. The daily Vercel Cron job (/api/cron/fetch-solves) — bulk, throttled.
//   2. The immediate backfill right after a handle passes ownership
//      verification (/api/handles/verify confirm) — verified handles only.
//
// STRICT ASSIGNMENT FILTER: only AC submissions whose problem is explicitly
// assigned to the user (via a sheet tagged with the user's own derived level)
// are recorded and awarded XP. Random solves outside the curriculum are
// ignored completely.
import { prisma } from "@/lib/prisma";
import {
  fetchUserStatus,
  type CFSubmission,
  buildProblemId,
  buildProblemUrl,
  buildProblemIdFromUrl,
  hasCfApiAccess,
} from "@/lib/codeforces";
import {
  awardSheetCompletionBonusTx,
  awardSheetProblemSolveTx,
  awardSheetTaskProgressTx,
  isChallengeTask,
} from "@/lib/xp-engine";
import { deriveSquadLevel } from "@/lib/squad-level";
import { parseGroupContestUrl } from "@/lib/cf-sheet-import";
import { fetchGroupContestSolves } from "@/lib/cf-group-sync";
import { codeforcesUrlFromDescription } from "@/lib/sheet-link";
import { Platform, Prisma, SubmissionVerdict } from "@prisma/client";

function mapVerdict(cfVerdict?: string): SubmissionVerdict {
  switch (cfVerdict) {
    case "OK":
      return SubmissionVerdict.AC;
    case "WRONG_ANSWER":
      return SubmissionVerdict.WA;
    case "TIME_LIMIT_EXCEEDED":
      return SubmissionVerdict.TLE;
    case "RUNTIME_ERROR":
      return SubmissionVerdict.RE;
    case "COMPILATION_ERROR":
      return SubmissionVerdict.CE;
    default:
      return SubmissionVerdict.OTHER;
  }
}

interface AssignedTaskRef {
  taskId: string;
  sheetId: string;
  sheetTitle: string;
  isChallenge: boolean;
}

interface SheetEntry {
  sheetId: string;
  sheetTitle: string;
  /** Codeforces task problem ids — what a synced AC submission can satisfy. */
  problemIds: string[];
  /** VJUDGE/INTERNAL task ids — satisfied by a manual tick, not by Codeforces. */
  manualTaskIds: string[];
}

/**
 * Builds the set of Codeforces problems explicitly assigned to a user: the
 * sheets tagged with the user's own derived level (inferred from their squad
 * name — the same rule /api/sheets uses). Problem identifiers are derived from
 * each task's CF URL via buildProblemIdFromUrl, matching the `problemId`
 * format stored on Submission rows (O(1) Set lookup).
 *
 * A trainee whose squad carries no level marker is assigned nothing: random
 * solves outside their level's sheets are never recorded or awarded.
 */
async function loadAssignedTasks(userId: string): Promise<{
  byProblemId: Map<string, AssignedTaskRef>;
  sheetsByProblemId: Map<string, string[]>;
  sheets: Map<string, SheetEntry>;
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { squad: { select: { name: true } } },
  });
  const level = deriveSquadLevel(user?.squad?.name);

  const assignedSheets =
    level === null
      ? []
      : await prisma.sheet.findMany({
          where: { level },
          include: { tasks: true },
        });

  const byProblemId = new Map<string, AssignedTaskRef>();
  const sheetsByProblemId = new Map<string, string[]>();
  const sheets = new Map<string, SheetEntry>();

  for (const sheet of assignedSheets) {
    const problemIds: string[] = [];
    const manualTaskIds: string[] = [];
    for (const task of sheet.tasks) {
      if (task.platform !== Platform.CODEFORCES) {
        manualTaskIds.push(task.id);
        continue;
      }
      const problemId = buildProblemIdFromUrl(task.problemUrl);
      // An unparseable CF URL can neither be synced nor ticked manually, so it
      // is left out of the sheet's totals rather than blocking completion.
      if (!problemId) continue;
      problemIds.push(problemId);
      if (!byProblemId.has(problemId)) {
        byProblemId.set(problemId, {
          taskId: task.id,
          sheetId: sheet.id,
          sheetTitle: sheet.title,
          isChallenge: isChallengeTask(task.title),
        });
      }
      const owners = sheetsByProblemId.get(problemId) ?? [];
      if (!owners.includes(sheet.id)) owners.push(sheet.id);
      sheetsByProblemId.set(problemId, owners);
    }
    sheets.set(sheet.id, { sheetId: sheet.id, sheetTitle: sheet.title, problemIds, manualTaskIds });
  }

  return { byProblemId, sheetsByProblemId, sheets };
}

/** Problem index ("A", "B2") from a group-contest task URL, if parseable. */
function taskProblemIndex(url: string): string | null {
  const m = url.match(/\/problem\/([A-Za-z0-9]+)\/?$/);
  return m ? m[1].toUpperCase() : null;
}

/**
 * Private-group-sheet solve detection: for every level sheet whose link points
 * at a Codeforces GROUP contest, read that contest's submissions through the
 * signed official API and auto-complete this trainee's ticked-pending tasks
 * whose problem they accepted. XP flows through the same ledger keys as a manual
 * tick, so it is idempotent and can never double-pay.
 */
async function syncGroupSheetSolves(
  userId: string,
  handle: string
): Promise<{ groupSolvesSynced: number; xpAwarded: number }> {
  const result = { groupSolvesSynced: 0, xpAwarded: 0 };
  if (!hasCfApiAccess()) return result;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { squad: { select: { name: true } } },
  });
  const level = deriveSquadLevel(user?.squad?.name);
  if (level === null) return result;

  const sheets = await prisma.sheet.findMany({
    where: { level },
    include: { tasks: { include: { progress: { where: { userId } } }, orderBy: { order: "asc" } } },
  });

  for (const sheet of sheets) {
    const link = codeforcesUrlFromDescription(sheet.description);
    const parsed = link ? parseGroupContestUrl(link) : null;
    if (!parsed) continue;

    const pending = sheet.tasks.filter(
      (t) =>
        t.platform !== Platform.CODEFORCES &&
        !(t.progress[0]?.isCompleted) &&
        taskProblemIndex(t.problemUrl) !== null
    );
    if (pending.length === 0) continue;

    let solves: Map<string, Set<string>>;
    try {
      solves = (await fetchGroupContestSolves(parsed.contestId)).solves;
    } catch (err) {
      console.warn("[GROUP_SYNC_WARN]", sheet.id, (err as Error).message);
      continue;
    }
    const solvedIndexes = solves.get(handle.toLowerCase());
    if (!solvedIndexes || solvedIndexes.size === 0) continue;

    // Completion totals mirror the manual-tick route exactly, so the +50 bonus
    // fires at the same threshold no matter which path marked the tasks done.
    const cfProblemIds = sheet.tasks
      .map((t) => (t.platform === Platform.CODEFORCES ? buildProblemIdFromUrl(t.problemUrl) : null))
      .filter((id): id is string => id !== null);
    const solvedCf = cfProblemIds.length
      ? new Set(
          (
            await prisma.submission.findMany({
              where: { userId, platform: Platform.CODEFORCES, problemId: { in: cfProblemIds } },
              select: { problemId: true },
            })
          ).map((row) => row.problemId)
        )
      : new Set<string>();
    const counted = sheet.tasks.filter(
      (t) => t.platform !== Platform.CODEFORCES || buildProblemIdFromUrl(t.problemUrl) !== null
    );
    const justTicked = new Set<string>();
    const solvedWith = (taskId: string) =>
      counted.filter((t) => {
        if (t.id === taskId || justTicked.has(t.id)) return true;
        if (t.platform === Platform.CODEFORCES) {
          return solvedCf.has(buildProblemIdFromUrl(t.problemUrl)!);
        }
        return t.progress[0]?.isCompleted ?? false;
      }).length;

    for (const task of pending) {
      const index = taskProblemIndex(task.problemUrl)!;
      if (!solvedIndexes.has(index)) continue;

      const xpDelta = await prisma.$transaction(async (tx) => {
        await tx.taskProgress.upsert({
          where: { userId_taskId: { userId, taskId: task.id } },
          update: { isCompleted: true, completedAt: new Date() },
          create: { userId, taskId: task.id, isCompleted: true, completedAt: new Date() },
        });
        const award = await awardSheetTaskProgressTx(tx, {
          userId,
          sheetId: sheet.id,
          sheetTitle: sheet.title,
          taskId: task.id,
          taskTitle: task.title,
          isChallenge: isChallengeTask(task.title),
          isCompleted: true,
          totalProblemsInSheet: counted.length,
          solvedProblemsInSheet: solvedWith(task.id),
        });
        return (
          (award.progressResult?.transaction.amount ?? 0) +
          (award.completionResult?.transaction.amount ?? 0)
        );
      });

      result.groupSolvesSynced++;
      result.xpAwarded += xpDelta;
      justTicked.add(task.id);
    }
  }

  return result;
}

/**
 * Fetches a single Codeforces handle's submissions and records ONLY the
 * accepted (AC) solves of problems assigned to the user through their
 * sheets — everything else is ignored. Idempotent: existing rows are left
 * untouched, so the earliest recorded `solvedAt` timestamp always wins.
 * Each newly recorded solve is routed through the XP engine
 * (SHEET_REGULAR/SHEET_CHALLENGE + one-time SHEET_COMPLETION bonus per sheet).
 */
export async function syncHandleSubmissions(
  handleRecord: {
    id: string;
    userId: string;
    handle: string;
  },
  /** Runs before the public solves are read, which a sweep uses to space its requests. */
  beforeReading?: () => Promise<unknown>
): Promise<{
  newSubmissions: number;
  ignoredSubmissions: number;
  xpAwarded: number;
  groupSolvesSynced: number;
}> {
  const assigned = await loadAssignedTasks(handleRecord.userId);
  // Only solves of assigned public problems are kept. Without any, there is nothing to
  // look for in the handle's history; group sheets are read from their contest below.
  let submissions: CFSubmission[] = [];
  if (assigned.byProblemId.size > 0) {
    await beforeReading?.();
    submissions = await fetchUserStatus(handleRecord.handle);
  }

  const acSubmissions = submissions.filter((s) => s.verdict === "OK" && s.problem?.index);

  // Know in advance which problemIds are already recorded, so we can report
  // an accurate "newly synced" count and compute per-sheet solved baselines.
  const existing = await prisma.submission.findMany({
    where: { userId: handleRecord.userId, platform: Platform.CODEFORCES },
    select: { problemId: true },
  });
  const preExistingIds = new Set(existing.map((s) => s.problemId));

  // Sort ascending by time so the earliest AC timestamp is preserved for each problem
  const sortedAc = [...acSubmissions].sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds);

  const toCreate: Array<{
    userId: string;
    platformHandleId: string;
    platform: Platform;
    problemId: string;
    problemName: string;
    problemUrl: string;
    problemRating: number | null;
    tags: string[];
    verdict: SubmissionVerdict;
    solvedAt: Date;
  }> = [];

  let ignoredSubmissions = 0;
  const seen = new Set(preExistingIds);

  for (const sub of sortedAc) {
    const contestId = sub.problem.contestId ?? sub.contestId;
    const problemId = buildProblemId(contestId, sub.problem.index);

    // STRICT FILTER: unassigned problems are ignored completely.
    if (!assigned.byProblemId.has(problemId)) {
      ignoredSubmissions++;
      continue;
    }
    if (!seen.has(problemId)) {
      seen.add(problemId);
      toCreate.push({
        userId: handleRecord.userId,
        platformHandleId: handleRecord.id,
        platform: Platform.CODEFORCES,
        problemId,
        problemName: sub.problem.name,
        problemUrl: buildProblemUrl(contestId, sub.problem.index),
        problemRating: sub.problem.rating ?? null,
        tags: sub.problem.tags ?? [],
        verdict: mapVerdict(sub.verdict),
        solvedAt: new Date(sub.creationTimeSeconds * 1000),
      });
    }
  }

  // Manual ticks (VJUDGE/INTERNAL) feed the same completion totals the sync
  // sees, so a mixed sheet can actually reach 100%.
  const allManualTaskIds = [...assigned.sheets.values()].flatMap((s) => s.manualTaskIds);
  const tickedTaskIds = allManualTaskIds.length
    ? new Set(
        (
          await prisma.taskProgress.findMany({
            where: {
              userId: handleRecord.userId,
              taskId: { in: allManualTaskIds },
              isCompleted: true,
            },
            select: { taskId: true },
          })
        ).map((row) => row.taskId)
      )
    : new Set<string>();

  const totalInSheet = (entry: SheetEntry) =>
    entry.problemIds.length + entry.manualTaskIds.length;

  // `seen` now holds every assigned problem this trainee has solved: the rows
  // already in the database plus everything about to be recorded. Each sheet's
  // completion bonus is measured against that set, so it fires exactly when that
  // sheet's own problem list is fully covered.
  const solvedInSheet = (entry: SheetEntry) =>
    entry.problemIds.filter((problemId) => seen.has(problemId)).length +
    entry.manualTaskIds.filter((taskId) => tickedTaskIds.has(taskId)).length;

  // Each solve is recorded AND awarded in one transaction: if the XP award
  // fails, the submission row rolls back too, so the next sync retries it
  // cleanly instead of leaving an un-rewarded solve behind forever.
  let xpAwarded = 0;
  let recorded = 0;
  for (const created of toCreate) {
    const ref = assigned.byProblemId.get(created.problemId)!;
    const entry = assigned.sheets.get(ref.sheetId)!;

    const result = await prisma.$transaction(async (tx) => {
      try {
        await tx.submission.create({ data: created });
      } catch (e) {
        // Unique constraint (userId, platform, problemId): a concurrent sync
        // already recorded this AC — its XP was awarded there, so skip here.
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
          return null;
        }
        throw e;
      }

      const awarded = await awardSheetProblemSolveTx(tx, {
        userId: handleRecord.userId,
        sheetId: entry.sheetId,
        sheetTitle: entry.sheetTitle,
        problemId: created.problemId,
        problemName: created.problemName,
        isChallenge: ref.isChallenge,
        totalProblemsInSheet: totalInSheet(entry),
        solvedProblemsInSheet: solvedInSheet(entry),
      });

      // The same problem can also sit on the trainee's other sheets. They get no
      // second problem XP — only the completion credit, which is what makes a
      // shared problem count toward every sheet that assigned it.
      let sharedCompletionXp = 0;
      for (const otherSheetId of assigned.sheetsByProblemId.get(created.problemId) ?? []) {
        if (otherSheetId === entry.sheetId) continue;
        const other = assigned.sheets.get(otherSheetId)!;
        const bonus = await awardSheetCompletionBonusTx(tx, {
          userId: handleRecord.userId,
          sheetId: other.sheetId,
          sheetTitle: other.sheetTitle,
          totalProblemsInSheet: totalInSheet(other),
          solvedProblemsInSheet: solvedInSheet(other),
        });
        if (bonus) sharedCompletionXp += bonus.transaction.amount;
      }

      return { ...awarded, sharedCompletionXp };
    });

    if (result) {
      recorded++;
      if (result.problemResult) xpAwarded += result.problemResult.transaction.amount;
      if (result.completionResult) xpAwarded += result.completionResult.transaction.amount;
      xpAwarded += result.sharedCompletionXp;
    }
  }

  // Private-group sheets are not visible to user.status (it only reports
  // problemset submissions), so their solves come from a signed contest.status
  // pass and pay XP through the manual tick keys.
  const groupSync = await syncGroupSheetSolves(handleRecord.userId, handleRecord.handle);

  await prisma.platformHandle.update({
    where: { id: handleRecord.id },
    data: { lastSyncedAt: new Date() },
  });

  return {
    newSubmissions: recorded,
    ignoredSubmissions,
    xpAwarded: xpAwarded + groupSync.xpAwarded,
    groupSolvesSynced: groupSync.groupSolvesSynced,
  };
}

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
  awardFinishedSheetsTx,
  awardSheetProblemSolveTx,
  isChallengeTask,
  markSheetTaskTx,
} from "@/lib/xp-engine";
import { deriveSquadLevel } from "@/lib/squad-level";
import { fetchGroupContestSolves } from "@/lib/cf-group-sync";
import { codeforcesUrlFromDescription, parseContestLink } from "@/lib/sheet-link";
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
  sheetId: string;
  sheetTitle: string;
  isChallenge: boolean;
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
  sheetIds: string[];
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
          include: { tasks: { where: { platform: Platform.CODEFORCES } } },
        });

  // A problem on two sheets pays once, on the first, and counts as done on both.
  const byProblemId = new Map<string, AssignedTaskRef>();
  for (const sheet of assignedSheets) {
    for (const task of sheet.tasks) {
      const problemId = buildProblemIdFromUrl(task.problemUrl);
      if (!problemId || byProblemId.has(problemId)) continue;
      byProblemId.set(problemId, {
        sheetId: sheet.id,
        sheetTitle: sheet.title,
        isChallenge: isChallengeTask(task.title),
      });
    }
  }

  return { byProblemId, sheetIds: assignedSheets.map((sheet) => sheet.id) };
}

/** Problem index ("A", "B2") from a task URL of this contest; null for any other contest's. */
export function taskProblemIndex(url: string, contestId: number): string | null {
  const m = url.match(/\/contest\/(\d+)\/problem\/([A-Za-z0-9]+)\/?$/);
  return m && Number(m[1]) === contestId ? m[2].toUpperCase() : null;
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
    const contest = link ? parseContestLink(link) : null;
    if (!contest?.inGroup) continue;

    const pending = sheet.tasks.filter(
      (t) =>
        t.platform !== Platform.CODEFORCES &&
        !(t.progress[0]?.isCompleted) &&
        taskProblemIndex(t.problemUrl, contest.contestId) !== null
    );
    if (pending.length === 0) continue;

    let solves: Map<string, Set<string>>;
    try {
      solves = (await fetchGroupContestSolves(contest.contestId)).solves;
    } catch (err) {
      console.warn("[GROUP_SYNC_WARN]", sheet.id, (err as Error).message);
      continue;
    }
    const solvedIndexes = solves.get(handle.toLowerCase());
    if (!solvedIndexes || solvedIndexes.size === 0) continue;

    for (const task of pending) {
      if (!solvedIndexes.has(taskProblemIndex(task.problemUrl, contest.contestId)!)) continue;
      result.xpAwarded += await prisma.$transaction((tx) =>
        markSheetTaskTx(tx, {
          userId,
          sheetId: sheet.id,
          sheetTitle: sheet.title,
          taskId: task.id,
          taskTitle: task.title,
          isChallenge: isChallengeTask(task.title),
          isCompleted: true,
        })
      );
      result.groupSolvesSynced++;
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
 * (SHEET_REGULAR/SHEET_CHALLENGE), then the finished sheets (SHEET_COMPLETION).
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

  // Know in advance which problemIds are already recorded, so only new ones are written.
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

  // Each solve is recorded AND awarded in one transaction: if the XP award
  // fails, the submission row rolls back too, so the next sync retries it
  // cleanly instead of leaving an un-rewarded solve behind forever.
  let xpAwarded = 0;
  let recorded = 0;
  for (const created of toCreate) {
    const xpPaid = await prisma.$transaction(async (tx) => {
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
      return awardSheetProblemSolveTx(tx, {
        userId: handleRecord.userId,
        problemId: created.problemId,
        problemName: created.problemName,
        ...assigned.byProblemId.get(created.problemId)!,
      });
    });
    if (xpPaid === null) continue;
    recorded++;
    xpAwarded += xpPaid;
  }

  // Private-group sheets are not visible to user.status (it only reports
  // problemset submissions), so their solves come from a signed contest.status
  // pass and pay XP through the manual tick keys.
  const groupSync = await syncGroupSheetSolves(handleRecord.userId, handleRecord.handle);

  // Last, once every solve is on record. Asked on every sync, not only after a new solve: a
  // sheet can also be finished by a coach's tick, or be made of problems solved long ago.
  xpAwarded += await prisma.$transaction((tx) =>
    awardFinishedSheetsTx(tx, handleRecord.userId, assigned.sheetIds)
  );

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

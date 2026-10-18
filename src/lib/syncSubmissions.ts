// src/lib/syncSubmissions.ts
// Shared logic for pulling a Codeforces handle's accepted submissions into
// our database. Used by BOTH:
//   1. The daily Vercel Cron job (/api/cron/fetch-solves) — bulk, throttled.
//   2. The immediate backfill right after a handle passes ownership
//      verification (/api/handles/verify confirm) — verified handles only.
//
// STRICT ASSIGNMENT FILTER: only AC submissions whose problem is explicitly
// assigned to the user (via a GLOBAL sheet or a SQUAD sheet of the user's
// squad) are recorded and awarded XP. Random solves outside the curriculum
// are ignored completely.
import { prisma } from "@/lib/prisma";
import {
  fetchUserStatus,
  buildProblemId,
  buildProblemUrl,
  buildProblemIdFromUrl,
} from "@/lib/codeforces";
import { awardSheetProblemSolveTx } from "@/lib/xp-engine";
import { Platform, Prisma, SubmissionVerdict, Visibility } from "@prisma/client";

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

/**
 * Builds the set of Codeforces problems explicitly assigned to a user:
 * every GLOBAL sheet plus the SQUAD sheets of the user's squad. Problem
 * identifiers are derived from each task's CF URL via buildProblemIdFromUrl,
 * matching the `problemId` format stored on Submission rows (O(1) Set lookup).
 */
async function loadAssignedTasks(userId: string): Promise<{
  byProblemId: Map<string, AssignedTaskRef>;
  problemsBySheet: Map<string, { sheetTitle: string; problemIds: string[] }>;
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { squadId: true },
  });

  const globalSheets = await prisma.sheet.findMany({
    where: { visibility: Visibility.GLOBAL },
    include: { tasks: true },
  });
  const squadSheets = user?.squadId
    ? await prisma.sheet.findMany({
        where: { visibility: Visibility.SQUAD, squadId: user.squadId },
        include: { tasks: true },
      })
    : [];

  const byProblemId = new Map<string, AssignedTaskRef>();
  const problemsBySheet = new Map<string, { sheetTitle: string; problemIds: string[] }>();

  for (const sheet of [...globalSheets, ...squadSheets]) {
    const problemIds: string[] = [];
    for (const task of sheet.tasks) {
      if (task.platform !== Platform.CODEFORCES) continue;
      const problemId = buildProblemIdFromUrl(task.problemUrl);
      if (!problemId) continue;
      problemIds.push(problemId);
      if (!byProblemId.has(problemId)) {
        byProblemId.set(problemId, {
          taskId: task.id,
          sheetId: sheet.id,
          sheetTitle: sheet.title,
          isChallenge: /challenge|تحدي/i.test(task.title),
        });
      }
    }
    problemsBySheet.set(sheet.id, { sheetTitle: sheet.title, problemIds });
  }

  return { byProblemId, problemsBySheet };
}

/**
 * Fetches a single Codeforces handle's submissions and records ONLY the
 * accepted (AC) solves of problems assigned to the user through their
 * sheets — everything else is ignored. Idempotent: existing rows are left
 * untouched, so the earliest recorded `solvedAt` timestamp always wins.
 * Each newly recorded solve is routed through the XP engine
 * (SHEET_REGULAR/SHEET_CHALLENGE + one-time SHEET_COMPLETION bonus per sheet).
 */
export async function syncHandleSubmissions(handleRecord: {
  id: string;
  userId: string;
  handle: string;
}): Promise<{ newSubmissions: number; ignoredSubmissions: number; xpAwarded: number }> {
  const [submissions, assigned] = await Promise.all([
    fetchUserStatus(handleRecord.handle),
    loadAssignedTasks(handleRecord.userId),
  ]);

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

  // Per-sheet solved baselines (before this sync) drive the completion bonus.
  const solvedCountBySheet = new Map<string, number>();
  for (const [sheetId, entry] of assigned.problemsBySheet) {
    solvedCountBySheet.set(
      sheetId,
      entry.problemIds.filter((pid) => preExistingIds.has(pid)).length
    );
  }

  // Each solve is recorded AND awarded in one transaction: if the XP award
  // fails, the submission row rolls back too, so the next sync retries it
  // cleanly instead of leaving an un-rewarded solve behind forever.
  let xpAwarded = 0;
  let recorded = 0;
  for (const created of toCreate) {
    const ref = assigned.byProblemId.get(created.problemId)!;
    const sheetEntry = assigned.problemsBySheet.get(ref.sheetId)!;
    const baseline = solvedCountBySheet.get(ref.sheetId) ?? 0;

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
      return awardSheetProblemSolveTx(tx, {
        userId: handleRecord.userId,
        sheetId: ref.sheetId,
        sheetTitle: sheetEntry.sheetTitle,
        problemId: created.problemId,
        problemName: created.problemName,
        isChallenge: ref.isChallenge,
        totalProblemsInSheet: sheetEntry.problemIds.length,
        currentSolvedCount: baseline,
      });
    });

    // The problem is solved regardless of whether this run recorded it, so
    // it always counts toward the sheet's completion baseline.
    solvedCountBySheet.set(ref.sheetId, baseline + 1);
    if (result) {
      recorded++;
      if (result.problemResult) xpAwarded += result.problemResult.transaction.amount;
      if (result.completionResult) xpAwarded += result.completionResult.transaction.amount;
    }
  }

  await prisma.platformHandle.update({
    where: { id: handleRecord.id },
    data: { lastSyncedAt: new Date() },
  });

  return { newSubmissions: recorded, ignoredSubmissions, xpAwarded };
}

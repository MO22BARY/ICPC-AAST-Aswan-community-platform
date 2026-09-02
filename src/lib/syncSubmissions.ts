// src/lib/syncSubmissions.ts
// Shared logic for pulling a Codeforces handle's accepted submissions into
// our database. Used by BOTH:
//   1. The daily Vercel Cron job (/api/cron/fetch-solves) — bulk, throttled.
//   2. An immediate one-off sync right after a user links their handle
//      (/api/handles POST) — so the dashboard isn't empty until the next
//      cron run (up to 24h later on the Hobby plan).
import { prisma } from "@/lib/prisma";
import { fetchUserStatus, buildProblemId, buildProblemUrl } from "@/lib/codeforces";
import { Platform, SubmissionVerdict } from "@prisma/client";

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

/**
 * Fetches all of a single Codeforces handle's submissions and upserts the
 * accepted (AC) ones into the Submission table. Idempotent — safe to call
 * repeatedly; existing rows are left untouched (`update: {}`), so the first
 * recorded `solvedAt` timestamp always wins.
 */
export async function syncHandleSubmissions(handleRecord: {
  id: string;
  userId: string;
  handle: string;
}): Promise<{ newSubmissions: number }> {
  const submissions = await fetchUserStatus(handleRecord.handle);
  const acSubmissions = submissions.filter((s) => s.verdict === "OK" && s.problem?.index);

  // Know in advance which problemIds are already recorded, so we can report
  // an accurate "newly synced" count (Prisma's upsert doesn't tell us
  // create-vs-update directly).
  const existing = await prisma.submission.findMany({
    where: { userId: handleRecord.userId, platform: Platform.CODEFORCES },
    select: { problemId: true },
  });
  const existingIds = new Set(existing.map((s) => s.problemId));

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

  for (const sub of sortedAc) {
    const contestId = sub.problem.contestId ?? sub.contestId;
    const problemId = buildProblemId(contestId, sub.problem.index);

    if (!existingIds.has(problemId)) {
      existingIds.add(problemId);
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

  if (toCreate.length > 0) {
    await prisma.submission.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
  }

  await prisma.platformHandle.update({
    where: { id: handleRecord.id },
    data: { lastSyncedAt: new Date() },
  });

  return { newSubmissions: toCreate.length };
}

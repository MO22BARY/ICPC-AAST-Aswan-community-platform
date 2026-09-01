// src/app/api/cron/fetch-solves/route.ts
// Vercel Cron entry point — periodically syncs Codeforces ratings + accepted
// submissions for every linked handle into the Prisma database.
//
// Schedule is declared in vercel.json:
//   { "crons": [{ "path": "/api/cron/fetch-solves", "schedule": "0 3 * * *" }] }
//
// NOTE: Vercel Hobby plan allows only ONE cron invocation per day, so this
// runs once daily (03:00 UTC). If upgraded to Vercel Pro, this can be changed
// to run more frequently (e.g. "0 */6 * * *" for every 6 hours) in vercel.json.
//
// Security: Vercel automatically sends `Authorization: Bearer $CRON_SECRET`
// on scheduled invocations — we verify it below before doing any work.

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchUserStatus, fetchUserInfo, buildProblemId, buildProblemUrl } from "@/lib/codeforces";
import { Platform, SubmissionVerdict } from "@prisma/client";

export const dynamic = "force-dynamic"; // never statically cache a cron endpoint
export const maxDuration = 60; // Vercel function budget for the whole batch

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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function GET(request: NextRequest) {
  // 1. Secure the endpoint
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = {
    handlesProcessed: 0,
    newSubmissions: 0,
    ratingsUpdated: 0,
    failures: [] as { handle: string; error: string }[],
  };

  try {
    const cfHandles = await prisma.platformHandle.findMany({
      where: { platform: Platform.CODEFORCES },
      select: { id: true, handle: true, userId: true },
    });

    // 2. Bulk-refresh ratings first (single batched call)
    try {
      const infos = await fetchUserInfo(cfHandles.map((h) => h.handle));
      await Promise.all(
        infos.map((info) => {
          const match = cfHandles.find((h) => h.handle.toLowerCase() === info.handle.toLowerCase());
          if (!match) return Promise.resolve();
          summary.ratingsUpdated++;
          return prisma.platformHandle.update({
            where: { id: match.id },
            data: {
              currentRating: info.rating ?? null,
              maxRating: info.maxRating ?? null,
              lastSyncedAt: new Date(),
            },
          });
        })
      );
    } catch (err) {
      summary.failures.push({ handle: "BULK_RATING_FETCH", error: (err as Error).message });
    }

    // 3. Fetch + upsert submissions per handle (sequential + throttled -> respects CF's rate limit)
    for (const handleRecord of cfHandles) {
      try {
        const submissions = await fetchUserStatus(handleRecord.handle);
        const acSubmissions = submissions.filter((s) => s.verdict === "OK");

        for (const sub of acSubmissions) {
          const contestId = sub.problem.contestId ?? sub.contestId;
          const problemId = buildProblemId(contestId, sub.problem.index);

          await prisma.submission.upsert({
            where: {
              userId_platform_problemId: {
                userId: handleRecord.userId,
                platform: Platform.CODEFORCES,
                problemId,
              },
            },
            update: {}, // immutable once recorded — first AC timestamp wins
            create: {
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
            },
          });
          summary.newSubmissions++;
        }

        summary.handlesProcessed++;
        await sleep(1500); // stay comfortably under CF's rate limit before the next handle
      } catch (err) {
        summary.failures.push({ handle: handleRecord.handle, error: (err as Error).message });
      }
    }

    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

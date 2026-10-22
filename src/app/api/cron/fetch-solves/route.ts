// src/app/api/cron/fetch-solves/route.ts
// Vercel Cron entry point — periodically syncs Codeforces ratings + accepted
// submissions for every linked handle into the Prisma database.
//
// Two passes share each run:
//   - user.status (anonymous) records accepted solves of public problems;
//   - contest.status (signed with CODEFORCES_API_KEY/SECRET) records the solves
//     made inside our community's PRIVATE group contests.
// Both live in `src/lib/syncSubmissions.ts` so the daily job and the
// on-verification sync in `/api/handles/verify` run the same logic.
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
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchUserInfo, CF_REQUEST_SPACING_MS } from "@/lib/codeforces";
import { syncHandleSubmissions } from "@/lib/syncSubmissions";
import { Platform } from "@prisma/client";

export const dynamic = "force-dynamic"; // never statically cache a cron endpoint
// Hobby's ceiling is 300s (5 min) once fluid compute is on — this used to say 60,
// which is what made one pass over the roster take weeks, not the plan itself.
export const maxDuration = 300;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// How many handles one invocation may claim. The 300s budget now allows far more,
// but the per-handle cost still needs a time-based budget before this grows.
const BATCH_SIZE = 10;
const HANDLE_THROTTLE_MS = CF_REQUEST_SPACING_MS;

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function executeSolveSync(request: NextRequest) {
  // 1. Secure the endpoint:
  //    - Scheduled Vercel Cron invocations send `Authorization: Bearer $CRON_SECRET`
  //    - Logged-in Admins can trigger manual runs directly from the dashboard
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const xCronHeader = request.headers.get("x-cron-secret");
  const hasCronSecretAuth =
    Boolean(cronSecret) &&
    ((authHeader !== null &&
      (timingSafeEqualString(authHeader, `Bearer ${cronSecret!}`) ||
        timingSafeEqualString(authHeader, cronSecret!))) ||
      (xCronHeader !== null && timingSafeEqualString(xCronHeader, cronSecret!)));

  let isAdmin = false;
  if (!hasCronSecretAuth) {
    try {
      const session = await getServerSession(authOptions);
      isAdmin = session?.user?.role === "ADMIN";
    } catch {
      isAdmin = false;
    }
  }

  if (!hasCronSecretAuth && !isAdmin) {
    if (!cronSecret) {
      return NextResponse.json(
        { error: "Server configuration error: CRON_SECRET is not set." },
        { status: 500 }
      );
    }
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = {
    handlesProcessed: 0,
    newSubmissions: 0,
    ignoredSubmissions: 0,
    groupSolvesSynced: 0,
    xpAwarded: 0,
    ratingsUpdated: 0,
    failures: [] as { handle: string; error: string }[],
  };

  try {
    // Never-synced handles go first. Postgres sorts NULLs last with "asc" and
    // Prisma 5 has no nulls-order option, so the NULL cohort gets its own
    // query and the stalest synced handles only top up the remaining slots.
    const whereBase = {
      platform: Platform.CODEFORCES,
      // Never sync/award solves for handles whose ownership was not
      // verified via the profile-code wizard.
      user: { isVerified: true },
    };
    const selectFields = { id: true, handle: true, userId: true };
    const neverSynced = await prisma.platformHandle.findMany({
      where: { ...whereBase, lastSyncedAt: null },
      select: selectFields,
      take: BATCH_SIZE,
    });
    const cfHandles =
      neverSynced.length >= BATCH_SIZE
        ? neverSynced
        : [
            ...neverSynced,
            ...(await prisma.platformHandle.findMany({
              where: { ...whereBase, lastSyncedAt: { not: null } },
              orderBy: { lastSyncedAt: "asc" },
              select: selectFields,
              take: BATCH_SIZE - neverSynced.length,
            })),
          ];

    // 2. Bulk-refresh ratings first (single batched call)
    try {
      const infos = await fetchUserInfo(cfHandles.map((h) => h.handle));
      await Promise.all(
        infos.map((info) => {
          const match = cfHandles.find((h) => h.handle.toLowerCase() === info.handle.toLowerCase());
          if (!match) return Promise.resolve();
          summary.ratingsUpdated++;
          return Promise.all([
            prisma.platformHandle.update({
              where: { id: match.id },
              data: {
                currentRating: info.rating ?? null,
                maxRating: info.maxRating ?? null,
              },
            }),
            prisma.user.update({
              where: { id: match.userId },
              data: {
                cfRating: info.rating ?? null,
                cfRank: info.rank ?? null,
                ...(info.avatar || info.titlePhoto
                  ? { cfAvatar: info.avatar || info.titlePhoto }
                  : {}),
              },
            }),
          ]);
        })
      );
    } catch (err) {
      summary.failures.push({ handle: "BULK_RATING_FETCH", error: (err as Error).message });
    }

    // 3. Fetch + upsert submissions per handle (sequential + throttled -> respects CF's rate limit)
    for (const handleRecord of cfHandles) {
      try {
        const { newSubmissions, ignoredSubmissions, xpAwarded, groupSolvesSynced } =
          await syncHandleSubmissions(handleRecord);
        summary.newSubmissions += newSubmissions;
        summary.ignoredSubmissions += ignoredSubmissions;
        summary.groupSolvesSynced += groupSolvesSynced;
        summary.xpAwarded += xpAwarded;
        summary.handlesProcessed++;
        await sleep(HANDLE_THROTTLE_MS); // stay comfortably under CF's rate limit before the next handle
      } catch (err) {
        summary.failures.push({ handle: handleRecord.handle, error: (err as Error).message });
      }
    }

    // Invalidate caches so scoreboard, trainee dashboards, and stats immediately update
    revalidatePath("/", "layout");
    revalidatePath("/scoreboard");
    revalidatePath("/admin");
    revalidatePath("/trainee");

    // A run where every single handle failed is an outage, not a success —
    // report it as 500 so cron monitoring/alerting can see it.
    if (cfHandles.length > 0 && summary.handlesProcessed === 0) {
      return NextResponse.json({ ok: false, summary }, { status: 500 });
    }

    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return executeSolveSync(request);
}

export async function POST(request: NextRequest) {
  return executeSolveSync(request);
}

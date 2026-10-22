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
// One daily invocation covers ~120 handles (see MAX_HANDLES_PER_RUN): a bigger
// roster refreshes over more than one day, never-synced handles going first and
// the oldest-synced ones filling whatever time is left.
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

function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
}

// The sweep owns the wall clock, so it stops short of maxDuration and leaves the
// tail of the budget for its own writes, revalidation and the response.
const SWEEP_BUDGET_MS = maxDuration * 1000 - 60_000;
// One handle costs a single Codeforces request plus the courtesy spacing, which is
// how many rows are worth claiming; the loop still stops on the clock, not here.
const MAX_HANDLES_PER_RUN = Math.floor(SWEEP_BUDGET_MS / (CF_REQUEST_SPACING_MS + 500));
const USER_INFO_CHUNK = 50; // Codeforces caps the handles list per user.info call
const DB_WRITE_CHUNK = 10; // a 240-way update fan-out would swamp the pooled connection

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
    // Claimed but left for the next run because the clock ran out.
    handlesDeferred: 0,
    newSubmissions: 0,
    ignoredSubmissions: 0,
    groupSolvesSynced: 0,
    xpAwarded: 0,
    ratingsUpdated: 0,
    elapsedMs: 0,
    failures: [] as { handle: string; error: string }[],
  };
  const startedAt = Date.now();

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
      take: MAX_HANDLES_PER_RUN,
    });
    const cfHandles =
      neverSynced.length >= MAX_HANDLES_PER_RUN
        ? neverSynced
        : [
            ...neverSynced,
            ...(await prisma.platformHandle.findMany({
              where: { ...whereBase, lastSyncedAt: { not: null } },
              orderBy: { lastSyncedAt: "asc" },
              select: selectFields,
              take: MAX_HANDLES_PER_RUN - neverSynced.length,
            })),
          ];

    // 2. Bulk-refresh ratings first. Chunked twice over: Codeforces caps how many
    //    handles fit in one user.info call, and the writes go out in small groups so
    //    the pooled database connection is never swamped by a full-roster fan-out.
    const ratingErrors: string[] = [];
    for (const group of chunk(cfHandles, USER_INFO_CHUNK)) {
      try {
        const infos = await fetchUserInfo(group.map((h) => h.handle));
        const updates: (() => Promise<unknown>)[] = [];
        for (const info of infos) {
          const match = group.find((h) => h.handle.toLowerCase() === info.handle.toLowerCase());
          if (!match) continue;
          summary.ratingsUpdated++;
          updates.push(() =>
            Promise.all([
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
            ])
          );
        }
        for (const writeGroup of chunk(updates, DB_WRITE_CHUNK)) {
          await Promise.all(writeGroup.map((run) => run()));
        }
      } catch (err) {
        ratingErrors.push((err as Error).message);
      }
    }
    // One entry for the whole pass: the pill reads failures as handles, and a
    // failed chunk of fifty is not fifty unreachable handles.
    if (ratingErrors.length > 0) {
      summary.failures.push({ handle: "BULK_RATING_FETCH", error: ratingErrors.join(" | ") });
    }

    // 3. Fetch + upsert submissions per handle (sequential + throttled -> respects
    //    CF's rate limit) until the clock runs out. A claim is not a lease: whatever
    //    the budget cuts off keeps its old lastSyncedAt and is simply picked up again
    //    next run, so stopping early costs freshness, never data.
    for (const [index, handleRecord] of cfHandles.entries()) {
      if (Date.now() - startedAt > SWEEP_BUDGET_MS) {
        summary.handlesDeferred = cfHandles.length - index;
        break;
      }
      // The spacing guards the NEXT Codeforces request, so it never runs after
      // the final handle of the batch — but it does run before the first one,
      // because the rating pass just used up part of the per-second allowance.
      await sleep(CF_REQUEST_SPACING_MS);
      try {
        const { newSubmissions, ignoredSubmissions, xpAwarded, groupSolvesSynced } =
          await syncHandleSubmissions(handleRecord);
        summary.newSubmissions += newSubmissions;
        summary.ignoredSubmissions += ignoredSubmissions;
        summary.groupSolvesSynced += groupSolvesSynced;
        summary.xpAwarded += xpAwarded;
        summary.handlesProcessed++;
      } catch (err) {
        summary.failures.push({ handle: handleRecord.handle, error: (err as Error).message });
      }
    }

    summary.elapsedMs = Date.now() - startedAt;

    // Invalidate caches so scoreboard, trainee dashboards, and stats immediately update
    revalidatePath("/", "layout");
    revalidatePath("/scoreboard");
    revalidatePath("/admin");
    revalidatePath("/trainee");

    // A run where every single handle failed is an outage, not a success —
    // report it as 500 so cron monitoring/alerting can see it. A batch cut off
    // by the clock is not an outage: nothing failed, it just did not reach the
    // tail of the roster, and the next run picks it up.
    if (cfHandles.length > 0 && summary.handlesProcessed === 0 && summary.handlesDeferred === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: `Every handle in the batch failed (${summary.failures.length} failures).`,
          summary,
        },
        { status: 500 }
      );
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

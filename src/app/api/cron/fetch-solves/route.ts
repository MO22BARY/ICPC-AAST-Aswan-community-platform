// src/app/api/cron/fetch-solves/route.ts
// Vercel Cron entry point — periodically syncs Codeforces ratings + accepted
// submissions for every linked handle into the Prisma database.
//
// Three passes share each run:
//   - user.info refreshes rating/rank/cover for the WHOLE roster. It is cheap
//     (fifty handles per request), so standings never wait on the passes below.
//   - Every group contest our sheets point at is read ONCE, up front, with a
//     signed contest.status (CODEFORCES_API_KEY/SECRET) — that is what makes the
//     solves made inside our community's PRIVATE group contests visible. Warming
//     the cache here is deliberate: the paging is many requests per contest, and
//     every trainee on a sheet needs the same answers.
//   - The solve sweep goes handle by handle until the clock runs out. A handle with
//     public problems assigned costs one user.status request; the rest cost none.
// Both solve passes live in `src/lib/syncSubmissions.ts` so the daily job and the
// on-verification sync in `/api/handles/verify` run the same logic.
//
// Schedule is declared in vercel.json. Vercel Hobby runs each cron entry once a day but
// allows many entries, so the night has three: a run stops on its clock, and the next one
// takes only the handles nobody has reached yet. With nobody left it ends at once.
// `?limit=N` (admin or CRON_SECRET only) claims N handles instead, which is how
// the dashboard's "Sync all" loop walks a big roster in batches it can report
// progress on. A limited batch rates only the handles it claims.
//
// Security: Vercel automatically sends `Authorization: Bearer $CRON_SECRET`
// on scheduled invocations — we verify it below before doing any work.

import { NextRequest, NextResponse } from "next/server";
import { getServerSession, type Session } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import crypto from "crypto";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { saveCfProfile } from "@/lib/cf-profile";
import { fetchProfiles, hasCfApiAccess, CF_REQUEST_SPACING_MS } from "@/lib/codeforces";
import { syncHandleSubmissions } from "@/lib/syncSubmissions";
import { fetchGroupContestSolves } from "@/lib/cf-group-sync";
import { noteSync } from "@/lib/last-sync";
import { closeForgottenDuels } from "@/lib/duel-cleanup";
import { codeforcesUrlFromDescription, parseContestLink } from "@/lib/sheet-link";
import { canManage } from "@/lib/roles";
import {
  MAX_HANDLES_PER_RUN,
  NIGHT_MS,
  NIGHTLY_CLAIM,
  SWEEP_BUDGET_MS,
  parseLimit,
  planBatch,
  sweepOrder,
} from "@/lib/sync-budget";
import { Platform } from "@prisma/client";

export const dynamic = "force-dynamic"; // never statically cache a cron endpoint
// Hobby's ceiling is 300s (5 min) once fluid compute is on — this used to say 60,
// which is what made one pass over the roster take weeks, not the plan itself.
// Keep this literal: Vercel reads it statically, and src/lib/sync-budget.ts
// derives the sweep window from the same number.
export const maxDuration = 300;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
}

const USER_INFO_CHUNK = 50; // Codeforces caps the handles list per user.info call
const DB_WRITE_CHUNK = 10; // a 240-way update fan-out would swamp the pooled connection

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function executeSolveSync(
  request: NextRequest,
  { allowSession }: { allowSession: boolean }
) {
  // 1. Secure the endpoint:
  //    - Scheduled Vercel Cron invocations send `Authorization: Bearer $CRON_SECRET`
  //    - Admin and Scientific trigger manual runs from the sheets tool
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const xCronHeader = request.headers.get("x-cron-secret");
  const hasCronSecretAuth =
    Boolean(cronSecret) &&
    ((authHeader !== null &&
      (timingSafeEqualString(authHeader, `Bearer ${cronSecret!}`) ||
        timingSafeEqualString(authHeader, cronSecret!))) ||
      (xCronHeader !== null && timingSafeEqualString(xCronHeader, cronSecret!)));

  let maySync = false;
  let session: Session | null = null;
  if (!hasCronSecretAuth) {
    // A browser session may run the sweep, but only by asking for it: a sync is a
    // write that spends Codeforces quota, and a GET is something a link or an <img>
    // can trigger. The daily Vercel cron still arrives as GET with the secret.
    if (!allowSession) {
      return NextResponse.json(
        { error: "Use POST to run a sync from the dashboard." },
        { status: 405, headers: { Allow: "POST" } }
      );
    }
    try {
      session = await getServerSession(authOptions);
      maySync = canManage(session?.user?.role, "sheets");
    } catch {
      maySync = false;
    }
  }

  if (!hasCronSecretAuth && !maySync) {
    if (!cronSecret) {
      return NextResponse.json(
        { error: "Server configuration error: CRON_SECRET is not set." },
        { status: 500 }
      );
    }
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // A manual batch is ~40 handles; three a minute keeps the "Sync all" loop
  // moving without letting a held-down button reserve the function all day.
  if (!hasCronSecretAuth && session?.user?.id) {
    const manual = checkRateLimit(`sync:${session.user.id}`, 3, 60_000);
    if (!manual.ok) {
      return NextResponse.json(
        { error: `A sync ran moments ago — try again in ${manual.retryAfterSeconds}s.` },
        { status: 429, headers: { "Retry-After": String(manual.retryAfterSeconds) } }
      );
    }
  }

  const limitParam = request.nextUrl.searchParams.get("limit");
  const limit = parseLimit(limitParam);
  if (limit === null) {
    return NextResponse.json(
      { error: `limit must be a whole number between 1 and ${MAX_HANDLES_PER_RUN}.` },
      { status: 400 }
    );
  }
  const isLimitedRun = limitParam !== null;
  const claim = isLimitedRun ? limit : NIGHTLY_CLAIM;
  const { freshShare } = planBatch(claim);

  const summary = {
    handlesProcessed: 0,
    // The batch size this run was asked to claim, so a looping client knows
    // whether a short run means "nothing left" or "the clock ran out".
    batchLimit: claim,
    // Claimed but left for the next run because the clock ran out.
    handlesDeferred: 0,
    newSubmissions: 0,
    ignoredSubmissions: 0,
    groupSolvesSynced: 0,
    // Group contests whose paging hit the cap, so some solves were never seen.
    groupContestsTruncated: 0,
    // Contests the clock would not let us warm; their first trainee pays the fetch.
    groupContestsCold: 0,
    xpAwarded: 0,
    ratingsUpdated: 0,
    elapsedMs: 0,
    failures: [] as { handle: string; error: string }[],
  };
  const startedAt = Date.now();
  const noteRun = () =>
    noteSync({
      startedAt: new Date(startedAt).toISOString(),
      finishedAt: new Date().toISOString(),
      done: summary.handlesProcessed,
      left: summary.handlesDeferred,
      failures: summary.failures,
    });

  try {
    // Never-synced handles go first, but only for their share of the batch: the
    // least-recently-synced handles keep the rest so a new-signup backlog cannot
    // starve them. Postgres sorts NULLs last with "asc" and Prisma 5 has no
    // nulls-order option, which is why the cohorts stay in two separate queries.
    const whereBase = {
      platform: Platform.CODEFORCES,
      // Never sync/award solves for handles whose ownership was not
      // verified via the profile-code wizard.
      user: { isVerified: true },
    };
    const selectFields = { id: true, handle: true, userId: true };
    // Oldest signup first, so a handle cannot be overtaken day after day by newer
    // joiners and wait forever behind a backlog bigger than one batch.
    const neverSynced = await prisma.platformHandle.findMany({
      where: { ...whereBase, lastSyncedAt: null },
      orderBy: { createdAt: "asc" },
      select: selectFields,
      take: freshShare,
    });
    const stalest = await prisma.platformHandle.findMany({
      where: {
        ...whereBase,
        lastSyncedAt: isLimitedRun ? { not: null } : { lt: new Date(startedAt - NIGHT_MS) },
      },
      orderBy: { lastSyncedAt: "asc" },
      select: selectFields,
      take: claim - neverSynced.length,
    });
    const cfHandles = sweepOrder(neverSynced, stalest);
    if (!isLimitedRun && (await closeForgottenDuels()) > 0) refreshStandings();
    // An earlier run tonight already reached everybody.
    if (!isLimitedRun && cfHandles.length === 0) return NextResponse.json({ ok: true, summary });

    // 2. Refresh ratings and cover photos. A full run reads the WHOLE roster
    //    because that pass costs one request per fifty handles and the standings
    //    should not wait on the sweep; a limited manual batch refreshes only the
    //    handles it actually claims, so looping "Sync all" never re-reads the
    //    same 200 profiles once per batch. Chunked for Codeforces' handles cap,
    //    spaced for its per-second limit, and the writes go out in small groups
    //    so the pooled connection never sees a full-roster burst.
    const ratingScope = isLimitedRun
      ? cfHandles
      : await prisma.platformHandle.findMany({ where: whereBase, select: selectFields });
    const ratingErrors: string[] = [];
    // The name on file after this pass, which is new for a member who renamed on Codeforces.
    const names = new Map<string, string>();
    for (const [groupIndex, group] of chunk(ratingScope, USER_INFO_CHUNK).entries()) {
      if (groupIndex > 0) await sleep(CF_REQUEST_SPACING_MS);
      try {
        const profiles = await fetchProfiles(group.map((h) => h.handle));
        for (const writeGroup of chunk(group, DB_WRITE_CHUNK)) {
          await Promise.all(
            writeGroup.map(async (link) => {
              const info = profiles.get(link.handle);
              if (!info) {
                summary.failures.push({ handle: link.handle, error: "Codeforces does not know this handle." });
                return;
              }
              names.set(link.id, await saveCfProfile(link, info));
              summary.ratingsUpdated++;
            })
          );
        }
      } catch (err) {
        ratingErrors.push((err as Error).message);
      }
    }
    // One entry for the whole pass: the pill lists failures by name, and a
    // failed chunk of fifty is not fifty unreachable handles.
    if (ratingErrors.length > 0) {
      summary.failures.push({ handle: "ratings", error: ratingErrors.join(" | ") });
    }

    // 3. Warm the private-group caches before rationing anything. One contest is a
    //    signed contest.status pass of up to twenty paged requests, and every
    //    trainee sharing that sheet needs the same answers — so the run pays for it
    //    once here instead of charging a whole contest's paging to whichever handle
    //    happens to come first. Warming gets half the sweep window; a contest left
    //    cold still syncs, its first trainee simply pays as before.
    if (hasCfApiAccess()) {
      const sheets = await prisma.sheet.findMany({ select: { description: true } });
      const contestIds = [
        ...new Set(
          sheets
            .map((sheet) => {
              const link = codeforcesUrlFromDescription(sheet.description);
              const contest = link ? parseContestLink(link) : null;
              return contest?.inGroup ? contest.contestId : null;
            })
            .filter((id): id is number => typeof id === "number")
        ),
      ];
      for (const [index, contestId] of contestIds.entries()) {
        if (Date.now() - startedAt > SWEEP_BUDGET_MS / 2) {
          summary.groupContestsCold = contestIds.length - index;
          break;
        }
        // Paging spaces its own pages, but not the jump between two contests —
        // Codeforces wants one request per second across the whole process.
        if (index > 0) await sleep(CF_REQUEST_SPACING_MS);
        try {
          const { truncatedAfter } = await fetchGroupContestSolves(contestId);
          // A capped pass means solves we never saw, so ticks that are really there
          // may not appear — say so rather than reporting a clean run.
          if (truncatedAfter !== null) {
            summary.groupContestsTruncated++;
            console.warn("[GROUP_TRUNCATED]", contestId, `paged ${truncatedAfter} submissions`);
          }
        } catch (err) {
          console.warn("[GROUP_WARM_WARN]", contestId, (err as Error).message);
        }
      }
    }

    // 4. Fetch + upsert submissions per handle, one after the other, until the clock
    //    runs out. A claim is not a lease: whatever
    //    the budget cuts off keeps its old lastSyncedAt and is simply picked up again
    //    next run, so stopping early costs freshness, never data.
    for (const [index, handleRecord] of cfHandles.entries()) {
      if (Date.now() - startedAt > SWEEP_BUDGET_MS) {
        summary.handlesDeferred = cfHandles.length - index;
        break;
      }
      try {
        const { newSubmissions, ignoredSubmissions, xpAwarded, groupSolvesSynced } =
          await syncHandleSubmissions(
            { ...handleRecord, handle: names.get(handleRecord.id) ?? handleRecord.handle },
            () => sleep(CF_REQUEST_SPACING_MS)
          );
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
    await noteRun();

    // Invalidate only the pages that show synced data. Revalidating the root
    // layout marks every page in the app stale, which at a full roster means
    // regenerating pages that never read a rating or a sheet tick.
    revalidatePath("/");
    refreshStandings();
    revalidatePath("/trainee");
    revalidatePath("/trainee/roadmap");
    revalidatePath("/admin");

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
    summary.failures.push({ handle: "sync", error: (err as Error).message });
    await noteRun();
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  // Cron only: the secret is the whole authorisation for a GET.
  return executeSolveSync(request, { allowSession: false });
}

export async function POST(request: NextRequest) {
  return executeSolveSync(request, { allowSession: true });
}

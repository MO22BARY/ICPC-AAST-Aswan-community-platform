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
//
// The actual per-handle fetch+upsert logic lives in `src/lib/syncSubmissions.ts`
// so it can be shared with the immediate on-link sync in `/api/handles` (POST).

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchUserInfo } from "@/lib/codeforces";
import { syncHandleSubmissions } from "@/lib/syncSubmissions";
import { Platform } from "@prisma/client";

export const dynamic = "force-dynamic"; // never statically cache a cron endpoint
export const maxDuration = 60; // Vercel function budget for the whole batch

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function executeSolveSync(request: NextRequest) {
  // 1. Secure the endpoint:
  //    - Scheduled Vercel Cron invocations send `Authorization: Bearer $CRON_SECRET`
  //    - Logged-in Admins can trigger manual runs directly from the dashboard
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const xCronHeader = request.headers.get("x-cron-secret");
  const hasCronSecretAuth =
    Boolean(cronSecret) &&
    (authHeader === `Bearer ${cronSecret}` ||
      authHeader === cronSecret ||
      xCronHeader === cronSecret);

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
    ratingsUpdated: 0,
    failures: [] as { handle: string; error: string }[],
  };

  try {
    const cfHandles = await prisma.platformHandle.findMany({
      where: { platform: Platform.CODEFORCES },
      select: { id: true, handle: true, userId: true },
      orderBy: [{ lastSyncedAt: "asc" }],
      take: 30,
    });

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
                lastSyncedAt: new Date(),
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
        const { newSubmissions } = await syncHandleSubmissions(handleRecord);
        summary.newSubmissions += newSubmissions;
        summary.handlesProcessed++;
        await sleep(1500); // stay comfortably under CF's rate limit before the next handle
      } catch (err) {
        summary.failures.push({ handle: handleRecord.handle, error: (err as Error).message });
      }
    }

    // Invalidate caches so scoreboard, trainee dashboards, and stats immediately update
    revalidatePath("/", "layout");
    revalidatePath("/scoreboard");
    revalidatePath("/dashboard/admin");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/admin");
    revalidatePath("/trainee");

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

// src/app/api/handles/sync/route.ts
// On-demand sync of Codeforces rating and submissions for the current user.
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { saveCfProfile } from "@/lib/cf-profile";
import { prisma } from "@/lib/prisma";
import { Platform } from "@prisma/client";
import { checkRateLimit } from "@/lib/rate-limit";
import { CodeforcesApiError, fetchUserInfo } from "@/lib/codeforces";
import { syncHandleSubmissions } from "@/lib/syncSubmissions";

// Codeforces is asked at its own pace, one request at a time: one for every 1000
// submissions, plus a contest read per sheet before its cache warms.
export const maxDuration = 300;

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Solve sync + XP only for ownership-verified handles — linking a handle
  // alone proves nothing about who owns the Codeforces account.
  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isVerified: true },
  });
  if (!currentUser?.isVerified) {
    return NextResponse.json(
      { error: "Verify your Codeforces handle with the submission verification wizard before syncing solves." },
      { status: 403 }
    );
  }

  const platformHandle = await prisma.platformHandle.findUnique({
    where: { userId_platform: { userId: session.user.id, platform: Platform.CODEFORCES } },
  });

  if (!platformHandle) {
    return NextResponse.json({ error: "No Codeforces handle linked to your account." }, { status: 404 });
  }

  // `lastSyncedAt` is written when a sync ends, so it cannot see one that is still running:
  // the presses are counted too.
  const justSynced =
    platformHandle.lastSyncedAt && Date.now() - platformHandle.lastSyncedAt.getTime() < 10_000;
  if (justSynced || !checkRateLimit(`handle-sync:${session.user.id}`, 2, 60_000).ok) {
    return NextResponse.json(
      { error: "Your solves were read a moment ago. Try again in a minute." },
      { status: 429 }
    );
  }

  // The profile first: after a rename on Codeforces the solves are under the new name.
  let handle = platformHandle.handle;
  try {
    const [info] = await fetchUserInfo([handle]);
    if (info) handle = await saveCfProfile(platformHandle, info);
  } catch (ratingErr) {
    console.warn("[SYNC_RATING_WARN]", ratingErr);
  }

  // Sync accepted submissions
  try {
    const { newSubmissions, groupSolvesSynced } = await syncHandleSubmissions({ ...platformHandle, handle });
    revalidatePath("/", "layout");
    revalidatePath("/settings");
    revalidatePath("/trainee");
    refreshStandings();
    return NextResponse.json({
      success: true,
      newSubmissions: newSubmissions + groupSolvesSynced,
      handle,
    });
  } catch (syncErr) {
    console.error("[SYNC_SUBMISSIONS_ERROR]", syncErr);
    return NextResponse.json(
      { error: syncErr instanceof CodeforcesApiError ? syncErr.message : "The sync did not finish. Please try again." },
      { status: 500 }
    );
  }
}

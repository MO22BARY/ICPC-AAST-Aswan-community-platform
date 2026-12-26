// src/app/api/handles/sync/route.ts
// On-demand sync of Codeforces rating and submissions for the current user.
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Platform } from "@prisma/client";
import { fetchUserInfo } from "@/lib/codeforces";
import { syncHandleSubmissions } from "@/lib/syncSubmissions";

// On-demand solve sync pages the CF API at 1.5s spacing — one request per
// 1000 submissions, plus a contest read per sheet before its cache warms.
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

  // 10-second cooldown to respect Codeforces API limits
  const now = new Date();
  if (platformHandle.lastSyncedAt && now.getTime() - platformHandle.lastSyncedAt.getTime() < 10000) {
    return NextResponse.json(
      { error: "Please wait a few seconds before syncing again." },
      { status: 429 }
    );
  }

  // Refresh rating info on both PlatformHandle and User profile
  try {
    const [info] = await fetchUserInfo([platformHandle.handle]);
    if (info) {
      await Promise.all([
        prisma.platformHandle.update({
          where: { id: platformHandle.id },
          data: {
            currentRating: info.rating ?? null,
            maxRating: info.maxRating ?? null,
          },
        }),
        prisma.user.update({
          where: { id: session.user.id },
          data: {
            cfRating: info.rating ?? null,
            cfRank: info.rank ?? null,
            ...(info.avatar || info.titlePhoto
              ? { cfAvatar: info.avatar || info.titlePhoto }
              : {}),
          },
        }),
      ]);
    }
  } catch (ratingErr) {
    console.warn("[SYNC_RATING_WARN]", ratingErr);
  }

  // Sync accepted submissions
  try {
    const { newSubmissions, groupSolvesSynced } = await syncHandleSubmissions(platformHandle);
    revalidatePath("/", "layout");
    revalidatePath("/settings");
    revalidatePath("/trainee");
    refreshStandings();
    return NextResponse.json({
      success: true,
      newSubmissions: newSubmissions + groupSolvesSynced,
      handle: platformHandle.handle,
    });
  } catch (syncErr) {
    console.error("[SYNC_SUBMISSIONS_ERROR]", syncErr);
    return NextResponse.json(
      { error: (syncErr as Error).message || "Failed to sync submissions from Codeforces." },
      { status: 500 }
    );
  }
}

// src/app/api/handles/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchUserInfo } from "@/lib/codeforces";
import { syncHandleSubmissions } from "@/lib/syncSubmissions";

export const maxDuration = 30; // link involves an immediate CF submission-history sync; give it headroom

// GET /api/handles -> list the current user's linked platform handles
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const handles = await prisma.platformHandle.findMany({ where: { userId: session.user.id } });
  return NextResponse.json({ handles });
}

const linkHandleSchema = z.object({
  platform: z.literal("CODEFORCES"), // only CF supports live verification for now
  handle: z.string().min(3).max(40),
});

// POST /api/handles -> link + verify a Codeforces handle for the current user
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = linkHandleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Single CF API call: fetchUserInfo also tells us whether the handle exists
  // (an empty result / CodeforcesApiError means it doesn't), avoiding a second
  // round-trip to Codeforces that previously doubled our request rate.
  let info;
  try {
    [info] = await fetchUserInfo([parsed.data.handle]);
  } catch {
    return NextResponse.json({ error: "This Codeforces handle could not be found." }, { status: 404 });
  }
  if (!info) {
    return NextResponse.json({ error: "This Codeforces handle could not be found." }, { status: 404 });
  }

  try {
    const platformHandle = await prisma.platformHandle.upsert({
      where: { userId_platform: { userId: session.user.id, platform: "CODEFORCES" } },
      update: {
        handle: parsed.data.handle,
        currentRating: info.rating ?? null,
        maxRating: info.maxRating ?? null,
        lastSyncedAt: new Date(),
      },
      create: {
        userId: session.user.id,
        platform: "CODEFORCES",
        handle: parsed.data.handle,
        currentRating: info.rating ?? null,
        maxRating: info.maxRating ?? null,
        lastSyncedAt: new Date(),
      },
    });

    const avatar =
      info.avatar ||
      info.titlePhoto ||
      `https://api.dicebear.com/7.x/bottts/svg?seed=${parsed.data.handle}`;
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        cfHandle: parsed.data.handle,
        cfRating: info.rating ?? null,
        cfRank: info.rank ?? null,
        cfAvatar: avatar,
      },
    });

    // Immediately backfill this user's solved-problem history so the dashboard
    // (Rating Chart / Total Solved / Consistency Heatmap) isn't empty until the
    // next daily cron run (up to 24h later on the Hobby plan). Best-effort: if
    // Codeforces is slow/rate-limited, the link itself must still succeed —
    // the daily cron will catch up on the next run regardless.
    let syncedNewSubmissions = 0;
    try {
      const result = await syncHandleSubmissions(platformHandle);
      syncedNewSubmissions = result.newSubmissions;
    } catch (syncErr) {
      console.error("[LINK_HANDLE_SYNC_ERROR]", syncErr);
    }

    revalidatePath("/", "layout");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/dashboard/admin");
    revalidatePath("/settings");
    revalidatePath("/trainee");
    revalidatePath("/admin");
    revalidatePath("/scoreboard");

    return NextResponse.json({ platformHandle, syncedNewSubmissions }, { status: 201 });
  } catch (err) {
    // @@unique([platform, handle]) — this CF handle is already linked to a different account.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { error: "This Codeforces handle is already linked to another account." },
        { status: 409 }
      );
    }
    console.error("[LINK_HANDLE_ERROR]", err);
    return NextResponse.json({ error: "Something went wrong while linking the handle." }, { status: 500 });
  }
}

const unlinkHandleSchema = z.object({
  platform: z.literal("CODEFORCES"),
});

// DELETE /api/handles -> unlink the current user's Codeforces handle
export async function DELETE(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = unlinkHandleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  await prisma.platformHandle.deleteMany({
    where: { userId: session.user.id, platform: parsed.data.platform },
  });

  revalidatePath("/", "layout");
  revalidatePath("/dashboard/trainee");
  revalidatePath("/dashboard/admin");
  revalidatePath("/settings");
  revalidatePath("/trainee");
  revalidatePath("/admin");
  revalidatePath("/scoreboard");

  return NextResponse.json({ success: true });
}

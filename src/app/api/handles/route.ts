// src/app/api/handles/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { handleLockedBy } from "@/lib/playing";
import { prisma } from "@/lib/prisma";
import { fetchUserInfo } from "@/lib/codeforces";

export const maxDuration = 300; // linking runs an immediate solve sync: spaced CF paging plus XP writes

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

// POST /api/handles -> link a Codeforces handle for the current user.
// Solve sync + XP are deliberately NOT run here: any CF account can be
// "linked" without proving ownership, so backfill only happens once the
// profile-code wizard (/api/handles/verify confirm) has verified it.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = linkHandleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const locked = await handleLockedBy(session.user.id);
  if (locked) return NextResponse.json({ error: locked }, { status: 409 });

  const requestedHandle = parsed.data.handle.trim();

  // Single CF API call: fetchUserInfo also tells us whether the handle exists
  // (an empty result / CodeforcesApiError means it doesn't), avoiding a second
  // round-trip to Codeforces that previously doubled our request rate.
  let info;
  try {
    [info] = await fetchUserInfo([requestedHandle]);
  } catch {
    return NextResponse.json({ error: "This Codeforces handle could not be found." }, { status: 404 });
  }
  if (!info) {
    return NextResponse.json({ error: "This Codeforces handle could not be found." }, { status: 404 });
  }

  const canonicalHandle = info.handle || requestedHandle;

  try {
    const avatar =
      info.avatar ||
      info.titlePhoto ||
      `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(canonicalHandle)}`;

    const { platformHandle, handleChanged } = await prisma.$transaction(async (tx) => {
      const existing = await tx.platformHandle.findUnique({
        where: { userId_platform: { userId: session.user.id, platform: "CODEFORCES" } },
        select: { handle: true },
      });
      const changed =
        !existing || existing.handle.toLowerCase() !== canonicalHandle.toLowerCase();

      const updatedHandle = await tx.platformHandle.upsert({
        where: { userId_platform: { userId: session.user.id, platform: "CODEFORCES" } },
        update: {
          handle: canonicalHandle,
          currentRating: info.rating ?? null,
          maxRating: info.maxRating ?? null,
          ...(changed ? { lastSyncedAt: null } : {}),
        },
        create: {
          userId: session.user.id,
          platform: "CODEFORCES",
          handle: canonicalHandle,
          currentRating: info.rating ?? null,
          maxRating: info.maxRating ?? null,
        },
      });

      await tx.user.update({
        where: { id: session.user.id },
        data: {
          cfHandle: canonicalHandle,
          cfRating: info.rating ?? null,
          cfRank: info.rank ?? null,
          cfAvatar: avatar,
          // Swapping to a different Codeforces handle MUST clear verification so
          // a verified account cannot pivot onto someone else's handle and sync
          // their solves without proving ownership.
          ...(changed
            ? {
                isVerified: false,
                verificationCode: null,
                verificationHandle: null,
              }
            : {}),
        },
      });

      return { platformHandle: updatedHandle, handleChanged: changed };
    });

    // No submission sync here — solves are only recorded/awarded after
    // ownership verification (see /api/handles/verify), so an unverified
    // handle can never farm XP from someone else's Codeforces account.
    revalidatePath("/", "layout");
    revalidatePath("/settings");
    revalidatePath("/trainee");
    revalidatePath("/admin");
    refreshStandings();

    return NextResponse.json({ platformHandle, needsVerification: handleChanged }, { status: 201 });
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

  const locked = await handleLockedBy(session.user.id);
  if (locked) return NextResponse.json({ error: locked }, { status: 409 });

  // Delete the platform handle and clear the denormalized profile fields
  // atomically so the account can immediately verify a different handle.
  await prisma.$transaction([
    prisma.platformHandle.deleteMany({
      where: { userId: session.user.id, platform: parsed.data.platform },
    }),
    prisma.user.update({
      where: { id: session.user.id },
      data: {
        cfHandle: null,
        cfAvatar: null,
        cfRating: null,
        cfRank: null,
        isVerified: false,
        verificationCode: null,
        verificationHandle: null,
      },
    }),
  ]);

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/trainee");
  revalidatePath("/admin");
  refreshStandings();

  return NextResponse.json({ success: true });
}

// src/app/api/handles/route.ts
// Reads and unlinks the caller's handle. Linking one happens only in /api/handles/verify, after
// its owner proved it: a name linked on trust would put a stranger's rating on the scoreboard.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { handleLockedBy } from "@/lib/playing";
import { prisma } from "@/lib/prisma";

// GET /api/handles -> list the current user's linked platform handles
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const handles = await prisma.platformHandle.findMany({ where: { userId: session.user.id } });
  return NextResponse.json({ handles });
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

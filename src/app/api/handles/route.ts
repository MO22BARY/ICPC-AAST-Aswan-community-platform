// src/app/api/handles/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyHandleExists, fetchUserInfo } from "@/lib/codeforces";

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

  const exists = await verifyHandleExists(parsed.data.handle);
  if (!exists) {
    return NextResponse.json({ error: "This Codeforces handle could not be found." }, { status: 404 });
  }

  const [info] = await fetchUserInfo([parsed.data.handle]);

  const platformHandle = await prisma.platformHandle.upsert({
    where: { userId_platform: { userId: session.user.id, platform: "CODEFORCES" } },
    update: {
      handle: parsed.data.handle,
      currentRating: info?.rating ?? null,
      maxRating: info?.maxRating ?? null,
      lastSyncedAt: new Date(),
    },
    create: {
      userId: session.user.id,
      platform: "CODEFORCES",
      handle: parsed.data.handle,
      currentRating: info?.rating ?? null,
      maxRating: info?.maxRating ?? null,
      lastSyncedAt: new Date(),
    },
  });

  return NextResponse.json({ platformHandle }, { status: 201 });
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

  return NextResponse.json({ success: true });
}

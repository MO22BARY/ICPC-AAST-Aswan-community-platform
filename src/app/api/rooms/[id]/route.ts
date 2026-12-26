// src/app/api/rooms/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";
import { isHttpUrl } from "@/lib/safe-url";

// Same caps as the create schema: a PATCH must not be the way around a limit.
const roomUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  roomNumber: z.string().max(60).optional(),
  building: z.string().trim().min(2).max(120).optional(),
  days: z.string().trim().min(2).max(100).optional(),
  hours: z.string().trim().min(2).max(100).optional(),
  assignedGroupId: z.string().max(100).optional(),
  assignedGroupName: z.string().max(100).optional(),
  coachName: z.string().max(100).optional(),
  capacity: z.number().int().positive().max(500).optional(),
  notes: z.string().max(1000).optional(),
  isOnline: z.boolean().optional(),
  meetingUrl: z.string().max(500).refine(isHttpUrl, "Use a full http(s) link.").optional(),
  meetingPlatform: z.string().max(60).optional(),
});

export const dynamic = "force-dynamic";

// PATCH /api/rooms/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "rooms")) {
    return NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });
  }

  const { id } = await params;
  const parsed = roomUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const room = await prisma.trainingRoom
    .update({
      where: { id },
      data: parsed.data,
    })
    .catch((err: unknown) => {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return null;
      throw err;
    });

  if (!room) {
    return NextResponse.json({ error: "Training room not found." }, { status: 404 });
  }

  revalidatePath("/", "layout");
  refreshStandings();
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, room });
}

// DELETE /api/rooms/[id]
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "rooms")) {
    return NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });
  }

  const { id } = await params;
  const removed = await prisma.trainingRoom
    .delete({ where: { id } })
    .catch((err: unknown) => {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return null;
      throw err;
    });

  if (!removed) {
    return NextResponse.json({ error: "Training room not found." }, { status: 404 });
  }

  revalidatePath("/", "layout");
  refreshStandings();
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, id, message: "Room removed" });
}

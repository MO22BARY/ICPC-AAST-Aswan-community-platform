// src/app/api/rooms/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

const roomUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  roomNumber: z.string().optional(),
  building: z.string().min(2).max(120).optional(),
  days: z.string().min(2).max(100).optional(),
  hours: z.string().min(2).max(100).optional(),
  assignedGroupId: z.string().optional(),
  assignedGroupName: z.string().optional(),
  coachName: z.string().optional(),
  capacity: z.number().int().positive().optional(),
  notes: z.string().optional(),
  isOnline: z.boolean().optional(),
  meetingUrl: z.string().optional(),
  meetingPlatform: z.string().optional(),
});

export const dynamic = "force-dynamic";

// PATCH /api/rooms/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const { id } = await params;
  const parsed = roomUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const room = await prisma.trainingRoom.update({
    where: { id },
    data: parsed.data,
  });

  revalidatePath("/", "layout");
  revalidatePath("/dashboard/admin/squads");
  revalidatePath("/dashboard/admin/rooms");
  revalidatePath("/dashboard/trainee");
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
  if (!session || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const { id } = await params;
  await prisma.trainingRoom.delete({ where: { id } });

  revalidatePath("/", "layout");
  revalidatePath("/dashboard/admin/squads");
  revalidatePath("/dashboard/admin/rooms");
  revalidatePath("/dashboard/trainee");
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, id, message: "Room removed" });
}

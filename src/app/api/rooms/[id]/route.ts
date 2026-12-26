// src/app/api/rooms/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";
import { roomSchema } from "@/lib/validations/room";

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
  // Same rules as a new room: a change must not be the way around a limit or a required field.
  const parsed = roomSchema.partial().safeParse(await request.json().catch(() => null));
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
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, id, message: "Room removed" });
}

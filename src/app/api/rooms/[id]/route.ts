// src/app/api/rooms/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { Role } from "@prisma/client";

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
  const body = await request.json();

  revalidatePath("/", "layout");
  revalidatePath("/dashboard/admin/squads");
  revalidatePath("/dashboard/admin/rooms");
  revalidatePath("/dashboard/trainee");
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, id, room: body });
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

  revalidatePath("/", "layout");
  revalidatePath("/dashboard/admin/squads");
  revalidatePath("/dashboard/admin/rooms");
  revalidatePath("/dashboard/trainee");
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, id, message: "Room removed" });
}

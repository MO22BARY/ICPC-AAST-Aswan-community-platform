// src/app/api/squads/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

const updateSquadSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  description: z.string().max(500).nullable().optional(),
});

// PATCH /api/squads/[id] -> edit squad (Admin only)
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
  const parsed = updateSquadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const updated = await prisma.squad.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name.trim() } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description?.trim() || null } : {}),
      },
    });

    revalidatePath("/", "layout");
    revalidatePath("/dashboard/admin/squads");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/admin/squads");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    revalidatePath("/scoreboard");

    return NextResponse.json({ squad: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to update group" },
      { status: 500 }
    );
  }
}

// DELETE /api/squads/[id] -> delete squad (Admin only)
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const { id } = await params;

  try {
    // 1. Unlink any members assigned to this squad so foreign keys don't block
    await prisma.user.updateMany({
      where: { squadId: id },
      data: { squadId: null },
    });

    // 2. Delete the squad record
    await prisma.squad.delete({
      where: { id },
    });

    revalidatePath("/", "layout");
    revalidatePath("/dashboard/admin/squads");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/admin/squads");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    revalidatePath("/scoreboard");

    return NextResponse.json({ success: true, message: "Group deleted successfully" });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to delete group" },
      { status: 500 }
    );
  }
}

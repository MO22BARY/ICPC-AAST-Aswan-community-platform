// src/app/api/squads/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";

const updateSquadSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().max(500).nullable().optional(),
});

// PATCH /api/squads/[id] -> edit squad (Admin and Operation)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "groups")) {
    return NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = updateSquadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const trimmedName = parsed.data.name?.trim();
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const squad = await tx.squad.update({
        where: { id },
        data: {
          ...(trimmedName !== undefined ? { name: trimmedName } : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description?.trim() || null }
            : {}),
        },
      });
      // Keep denormalized TrainingRoom.assignedGroupName in sync with the renamed squad.
      if (trimmedName !== undefined) {
        await tx.trainingRoom.updateMany({
          where: { assignedGroupId: id },
          data: { assignedGroupName: trimmedName },
        });
      }
      return squad;
    });

    revalidatePath("/", "layout");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    refreshStandings();

    return NextResponse.json({ squad: updated });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "A group with that name already exists." }, { status: 409 });
    }
    console.error("[SQUAD_PATCH_ERROR]", err);
    return NextResponse.json({ error: "Failed to update group." }, { status: 500 });
  }
}

// DELETE /api/squads/[id] -> delete squad (Admin and Operation)
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "groups")) {
    return NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });
  }

  const { id } = await params;

  try {
    await prisma.$transaction(async (tx) => {
      // 1. Unlink any members assigned to this squad so foreign keys don't block
      await tx.user.updateMany({
        where: { squadId: id },
        data: { squadId: null },
      });
      // 2. Clear denormalized room references pointing at this deleted squad
      await tx.trainingRoom.updateMany({
        where: { assignedGroupId: id },
        data: { assignedGroupId: "", assignedGroupName: "Unassigned" },
      });
      // 3. Delete the squad record
      await tx.squad.delete({ where: { id } });
    });

    revalidatePath("/", "layout");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    refreshStandings();

    return NextResponse.json({ success: true, message: "Group deleted successfully" });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }
    console.error("[SQUAD_DELETE_ERROR]", err);
    return NextResponse.json({ error: "Failed to delete group." }, { status: 500 });
  }
}

// src/app/api/squads/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { deriveSquadLevel } from "@/lib/squad-level";
import { canTakeAttendance } from "@/lib/roles";

// GET /api/squads -> list squads (Admin & operations: all, Trainee: own squad only)
export async function GET() {
  const session = await getServerSession(authOptions);
  const where = !session
    ? {}
    : canTakeAttendance(session.user.role)
      ? {}
      : { id: session.user.squadId ?? "__none__" };

  const [squads, rooms] = await Promise.all([
    prisma.squad.findMany({
      where,
      include: {
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    // TrainingRoom.assignedGroupId is the only real room allocation we have.
    prisma.trainingRoom.findMany({
      select: { assignedGroupId: true, name: true, roomNumber: true },
    }),
  ]);

  const roomByGroupId = new Map(
    rooms.filter((room) => room.assignedGroupId).map((room) => [room.assignedGroupId, room.roomNumber || room.name])
  );

  return NextResponse.json({
    squads: squads.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      memberCount: s._count.members,
      room: roomByGroupId.get(s.id) ?? "Unassigned",
      level: deriveSquadLevel(s.name),
    })),
  });
}

const createSquadSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(500).optional(),
});

// POST /api/squads -> create a squad (Admin only)
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createSquadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const squad = await prisma.squad.create({ data: parsed.data });

  // Invalidate server cache so admin and trainee views immediately reflect the new group
  revalidatePath("/", "layout");
  revalidatePath("/admin/squads");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  revalidatePath("/scoreboard");

  return NextResponse.json({ squad }, { status: 201 });
}

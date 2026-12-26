// src/app/api/squads/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deriveSquadLevel } from "@/lib/squad-level";
import { isStaff, canManage } from "@/lib/roles";

// GET /api/squads -> list squads (staff: all, Trainee: own squad only)
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const where = isStaff(session.user.role)
    ? {}
    : { members: { some: { id: session.user.id } } };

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
  name: z.string().trim().min(2).max(80),
  description: z.string().max(500).optional(),
});

// POST /api/squads -> create a squad (Admin and Operation)
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "groups")) {
    return NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSquadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  let squad;
  try {
    squad = await prisma.squad.create({ data: parsed.data });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "A group with that name already exists." }, { status: 409 });
    }
    throw err;
  }

  // Invalidate server cache so admin and trainee views immediately reflect the new group
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  refreshStandings();

  return NextResponse.json({ squad }, { status: 201 });
}

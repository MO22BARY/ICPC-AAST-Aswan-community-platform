// src/app/api/rooms/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isStaff, canManage } from "@/lib/roles";
import { deriveSquadLevel, levelGroupLabel, NO_GROUP_ID, OPEN_LAB } from "@/lib/squad-level";
import { roomSchema } from "@/lib/validations/room";

export const dynamic = "force-dynamic";

// GET /api/rooms -> rooms visible to the caller. A trainee is shown the room his own
// squad is allocated to, plus the ones opened for his whole level or for everybody —
// not the whole board. Staff see every room; an anonymous caller sees none.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ rooms: [] });
  if (isStaff(session.user.role)) {
    return NextResponse.json({ rooms: await prisma.trainingRoom.findMany({ orderBy: { createdAt: "asc" } }) });
  }

  // Asked fresh: the session learns of a new group up to a minute late.
  const viewer = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { squad: { select: { id: true, name: true } } },
  });
  const squad = viewer?.squad;
  const level = deriveSquadLevel(squad?.name);
  const rooms = await prisma.trainingRoom.findMany({
    where: {
      OR: [
        ...(squad ? [{ assignedGroupId: squad.id }] : []),
        {
          assignedGroupId: NO_GROUP_ID,
          assignedGroupName: { in: level ? [levelGroupLabel(level), OPEN_LAB] : [OPEN_LAB] },
        },
      ],
    },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ rooms });
}

// POST /api/rooms -> create / sync a room (Admin and Operation) and invalidate caches immediately
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "rooms")) {
    return NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = roomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const room = await prisma.trainingRoom.create({ data: parsed.data });

  // Invalidate server cache across both admin and trainee views immediately
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, room }, { status: 201 });
}

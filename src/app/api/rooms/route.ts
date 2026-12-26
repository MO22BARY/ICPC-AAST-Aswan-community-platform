// src/app/api/rooms/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isStaff, canManage } from "@/lib/roles";
import { isHttpUrl } from "@/lib/safe-url";

export const dynamic = "force-dynamic";

// No invented fallbacks here: a default like `roomNumber: "101"` or
// `coachName: "ICPC Coach"` would be written to the database as if the admin
// had typed it. Every field a room is labelled with must come from the form.
const trainingRoomSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(100),
  roomNumber: z.string().trim().min(1).max(60),
  building: z.string().trim().min(2).max(120),
  days: z.string().trim().min(2).max(100),
  hours: z.string().trim().min(2).max(100),
  assignedGroupId: z.string().min(1).max(100),
  assignedGroupName: z.string().min(1).max(100),
  coachName: z.string().trim().min(2).max(100),
  capacity: z.number().int().positive().max(500).default(35),
  notes: z.string().max(1000).optional(),
  isOnline: z.boolean().optional(),
  meetingUrl: z.string().max(500).refine(isHttpUrl, "Use a full http(s) link.").optional(),
  meetingPlatform: z.string().max(60).optional(),
});

// GET /api/rooms -> rooms visible to the caller. A room belongs to one group, so
// a trainee is shown the room his own squad is allocated to — not the whole
// board. Staff see every room; an anonymous caller sees none.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ rooms: [] });

  const staff = isStaff(session.user.role);
  // Asked fresh: the session learns of a new group up to a minute late.
  const squadId = staff
    ? null
    : (await prisma.user.findUnique({ where: { id: session.user.id }, select: { squadId: true } }))?.squadId;
  // A trainee without a squad has no room to show.
  if (!staff && !squadId) return NextResponse.json({ rooms: [] });

  const rooms = await prisma.trainingRoom.findMany({
    where: squadId ? { assignedGroupId: squadId } : {},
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
  const parsed = trainingRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { id: _id, ...data } = parsed.data;
  const room = await prisma.trainingRoom.create({ data });

  // Invalidate server cache across both admin and trainee views immediately
  revalidatePath("/", "layout");
  refreshStandings();
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, room }, { status: 201 });
}

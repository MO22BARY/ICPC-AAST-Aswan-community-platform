// src/app/api/rooms/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

const trainingRoomSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2).max(100),
  roomNumber: z.string().default("101"),
  building: z.string().min(2).max(120),
  days: z.string().min(2).max(100),
  hours: z.string().min(2).max(100),
  assignedGroupId: z.string().default("all"),
  assignedGroupName: z.string().default("All Cohorts"),
  coachName: z.string().default("ICPC Coach"),
  capacity: z.number().default(35),
  notes: z.string().optional(),
  isOnline: z.boolean().optional(),
  meetingUrl: z.string().optional(),
  meetingPlatform: z.string().optional(),
});

// GET /api/rooms -> durable rooms visible to authenticated users
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rooms = await prisma.trainingRoom.findMany({
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ rooms });
}

// POST /api/rooms -> create / sync a room and invalidate caches immediately
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = trainingRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { id: _id, ...data } = parsed.data;
  const room = await prisma.trainingRoom.create({ data });

  // Invalidate server cache across both admin and trainee views immediately
  revalidatePath("/", "layout");
  revalidatePath("/dashboard/admin/squads");
  revalidatePath("/dashboard/admin/rooms");
  revalidatePath("/dashboard/trainee");
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, room }, { status: 201 });
}

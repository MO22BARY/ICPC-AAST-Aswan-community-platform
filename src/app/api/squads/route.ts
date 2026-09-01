// src/app/api/squads/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

// GET /api/squads -> list squads (Admin: all, Mentor: own, Trainee: own squad only)
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { role, id: userId, squadId } = session.user;

  const where =
    role === Role.ADMIN
      ? {}
      : role === Role.MENTOR
      ? { mentorId: userId }
      : { id: squadId ?? "__none__" };

  const squads = await prisma.squad.findMany({
    where,
    include: {
      mentor: { select: { name: true } },
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    squads: squads.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      mentorName: s.mentor.name,
      memberCount: s._count.members,
    })),
  });
}

const createSquadSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(500).optional(),
  mentorId: z.string().cuid(),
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

  const mentor = await prisma.user.findUnique({ where: { id: parsed.data.mentorId } });
  if (!mentor || mentor.role !== Role.MENTOR) {
    return NextResponse.json({ error: "mentorId must reference an existing MENTOR user" }, { status: 400 });
  }

  const squad = await prisma.squad.create({ data: parsed.data });
  return NextResponse.json({ squad }, { status: 201 });
}

// src/app/api/users/route.ts
// Staff user management: list users, filterable by role. OPERATION staff may
// only read the trainee roster (no emails) — that is all attendance needs.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { canTakeAttendance } from "@/lib/roles";

// GET /api/users?role=ADMIN -> list users (Admin: everyone, Operation: trainees only)
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !canTakeAttendance(session.user.role)) {
    return NextResponse.json({ error: "Forbidden — Admins and operations only" }, { status: 403 });
  }

  const isOperations = session.user.role === Role.OPERATION;
  const { searchParams } = new URL(request.url);
  const requestedRole = searchParams.get("role") as Role | null;
  const role = isOperations ? Role.TRAINEE : requestedRole;

  const users = await prisma.user.findMany({
    where: role ? { role } : undefined,
    select: {
      id: true,
      name: true,
      // Contact details stay with admins.
      email: isOperations ? false : true,
      role: true,
      squadId: true,
      cfHandle: true,
      squad: { select: { id: true, name: true } },
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ users });
}

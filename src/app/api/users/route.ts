// src/app/api/users/route.ts
// Staff user management: list users, filterable by role. Every staff role but the
// Admin reads only the trainee roster (no emails) — that is all their tools need.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { canManage, isStaff, traineeWhere } from "@/lib/roles";

// GET /api/users?role=ADMIN -> list users (Admin: everyone, other staff: trainees only)
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !isStaff(session.user.role)) {
    return NextResponse.json({ error: "Forbidden — staff only" }, { status: 403 });
  }

  // Only staff-tool owners (Admins) read the whole directory and contact details;
  // every other manager only needs the trainee roster.
  const traineeRosterOnly = !canManage(session.user.role, "staff");
  const { searchParams } = new URL(request.url);
  const rawRole = searchParams.get("role");
  const validRoles = new Set<string>(Object.values(Role));
  if (!traineeRosterOnly && rawRole !== null && !validRoles.has(rawRole)) {
    return NextResponse.json({ error: "Invalid role filter." }, { status: 400 });
  }
  const requestedRole = rawRole as Role | null;
  const role = traineeRosterOnly ? Role.TRAINEE : requestedRole;
  // Asking for TRAINEE means "everyone who trains here", which now includes staff
  // the owner put in a group; asking for another role stays an exact match.
  const where = role === Role.TRAINEE ? traineeWhere() : role ? { role } : undefined;

  const users = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      // Contact details stay with admins.
      email: traineeRosterOnly ? false : true,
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

const bulkSquadSchema = z.object({
  ids: z.array(z.string().cuid()).min(1).max(500),
  squadId: z.string().cuid().nullable(),
});

// PATCH /api/users -> Admin and Operation: move a whole batch of accounts into one squad.
// Any account can be moved, because belonging to a training group is what makes a
// staff member a trainee too; their ADMIN/OPERATION powers are untouched.
export async function PATCH(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "groups")) {
    return NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });
  }

  const parsed = bulkSquadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.squadId) {
    const squad = await prisma.squad.findUnique({ where: { id: parsed.data.squadId } });
    if (!squad) {
      return NextResponse.json({ error: "squadId does not reference an existing squad" }, { status: 400 });
    }
  }

  const { count } = await prisma.user.updateMany({
    where: { id: { in: parsed.data.ids } },
    data: { squadId: parsed.data.squadId },
  });

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  refreshStandings();

  return NextResponse.json({ count });
}

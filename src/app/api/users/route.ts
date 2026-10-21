// src/app/api/users/route.ts
// Staff user management: list users, filterable by role. OPERATION staff may
// only read the trainee roster (no emails) — that is all attendance needs.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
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

const bulkSquadSchema = z.object({
  ids: z.array(z.string().cuid()).min(1).max(500),
  squadId: z.string().cuid().nullable(),
});

// PATCH /api/users -> Admin only: move a whole batch of trainees into one squad.
// Trainees only, so a bulk call can never reassign staff accounts.
export async function PATCH(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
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
    where: { id: { in: parsed.data.ids }, role: Role.TRAINEE },
    data: { squadId: parsed.data.squadId },
  });

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  revalidatePath("/scoreboard");

  return NextResponse.json({ count });
}

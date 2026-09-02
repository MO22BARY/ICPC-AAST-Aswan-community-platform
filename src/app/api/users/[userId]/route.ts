// src/app/api/users/[userId]/route.ts
// Admin-only: change a user's role and/or squad assignment.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

const updateUserSchema = z.object({
  role: z.nativeEnum(Role).optional(),
  squadId: z.string().cuid().nullable().optional(),
});

// PATCH /api/users/[userId] -> promote/demote a user, or (re)assign to a squad
export async function PATCH(request: NextRequest, { params }: { params: { userId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  if (parsed.data.role && params.userId === session.user.id && parsed.data.role !== Role.ADMIN) {
    return NextResponse.json({ error: "You cannot remove your own Admin role." }, { status: 400 });
  }
  if (parsed.data.squadId) {
    const squad = await prisma.squad.findUnique({ where: { id: parsed.data.squadId } });
    if (!squad) {
      return NextResponse.json({ error: "squadId does not reference an existing squad" }, { status: 400 });
    }
  }

  const user = await prisma.user.update({
    where: { id: params.userId },
    data: parsed.data,
    select: { id: true, name: true, email: true, role: true, squadId: true },
  });

  return NextResponse.json({ user });
}

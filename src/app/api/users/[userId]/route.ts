// src/app/api/users/[userId]/route.ts
// Change a user's role and/or squad assignment. Only the Admin hands out roles;
// the groups tool (Operation) may move an account between squads.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma, Role } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";

const updateUserSchema = z.object({
  role: z.nativeEnum(Role).optional(),
  squadId: z.string().cuid().nullable().optional(),
});

// PATCH /api/users/[userId] -> promote/demote a user, or (re)assign to a squad
export async function PATCH(request: NextRequest, { params }: { params: { userId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const isAdmin = session.user.role === Role.ADMIN;
  if (!isAdmin && !canManage(session.user.role, "groups")) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  if (!isAdmin && parsed.data.role !== undefined) {
    return NextResponse.json(
      { error: "Forbidden — only an Admin changes a role." },
      { status: 403 }
    );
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

  const user = await prisma.user
    .update({
      where: { id: params.userId },
      data: parsed.data,
      select: { id: true, name: true, email: true, role: true, squadId: true },
    })
    .catch((err: unknown) => {
      // P2025 = record does not exist -> surface a 404 instead of a raw 500.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
        return null;
      }
      throw err;
    });

  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  revalidatePath("/scoreboard");

  return NextResponse.json({ user });
}

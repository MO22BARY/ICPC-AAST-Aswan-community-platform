// src/app/api/users/[userId]/route.ts
// Change a user's role and/or squad assignment, or delete the account. Only the
// Admin hands out roles; the groups tool (Operation) may move an account between
// squads, and the accounts tool (Admin + Operation) may remove one.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { Prisma, Role } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { FOUNDER_USERNAME, isFounder } from "@/lib/founder";
import { ChampionsError, handOverTeams } from "@/lib/champions-store";
import { prisma } from "@/lib/prisma";
import { accountDeleteBlockReason, canManage } from "@/lib/roles";

const updateUserSchema = z.object({
  role: z.nativeEnum(Role).optional(),
  squadId: z.string().cuid().nullable().optional(),
});

// PATCH /api/users/[userId] -> promote/demote a user, or (re)assign to a squad
export async function PATCH(request: NextRequest, props: { params: Promise<{ userId: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // The editor's role is read back from the row, not trusted from the token.
  const editor = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { username: true, role: true },
  });
  if (!editor) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const canManageStaff = canManage(editor.role, "staff");
  if (!canManageStaff && !canManage(editor.role, "groups")) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  if (!canManageStaff && parsed.data.role !== undefined) {
    return NextResponse.json(
      { error: "Forbidden — only an Admin changes a role." },
      { status: 403 }
    );
  }
  if (parsed.data.role !== undefined) {
    const target = await prisma.user.findUnique({
      where: { id: params.userId },
      select: { username: true, role: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    // The founder's role is set by nobody through this API, and staff roles are
    // his to hand out: an admin moves trainees between squads, he does not mint
    // another admin or demote one.
    if (isFounder(target.username)) {
      return NextResponse.json(
        { error: `The ${FOUNDER_USERNAME} role is never changed here.` },
        { status: 403 }
      );
    }
    const touchesStaff = target.role !== Role.TRAINEE || parsed.data.role !== Role.TRAINEE;
    if (touchesStaff && !isFounder(editor.username)) {
      return NextResponse.json(
        { error: `Only ${FOUNDER_USERNAME} hands out staff roles.` },
        { status: 403 }
      );
    }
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
      select: {
        id: true,
        name: true,
        email: canManageStaff,
        role: true,
        squadId: true,
      },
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
  refreshStandings();

  return NextResponse.json({ user });
}

// DELETE /api/users/[userId] -> remove an account for good.
export async function DELETE(
  _request: NextRequest,
  props: { params: Promise<{ userId: string }> }
) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // A token keeps the role it was minted with, so the power to delete is read back
  // from the row instead of trusted from the cookie.
  const viewer = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true },
  });
  if (!viewer || !canManage(viewer.role, "accounts")) {
    return NextResponse.json(
      { error: "Forbidden — only an Admin or Operation removes an account." },
      { status: 403 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { id: params.userId },
    select: {
      id: true,
      username: true,
      name: true,
      role: true,
      _count: { select: { createdSheets: true } },
    },
  });
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const blocked = accountDeleteBlockReason(viewer, target);
  if (blocked) {
    return NextResponse.json({ error: blocked }, { status: 403 });
  }

  const reassignedSheets = target._count.createdSheets;

  // Every other row hangs off the account with onDelete: Cascade, so the delete
  // takes the attendance, XP and solve history with it. A sheet is different: its
  // author column is required and cannot cascade, and the community keeps reading
  // the sheet — so it changes hands instead of disappearing.
  try {
    await prisma.$transaction(async (tx) => {
      if (reassignedSheets > 0) {
        await tx.sheet.updateMany({
          where: { createdById: target.id },
          data: { createdById: viewer.id },
        });
      }
      await handOverTeams(tx, target.id);
      await tx.user.delete({ where: { id: target.id } });
    });
  } catch (err) {
    if (err instanceof ChampionsError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  refreshStandings();
  revalidatePath(`/profile/${target.username}`);

  return NextResponse.json({
    deleted: { id: target.id, username: target.username, name: target.name },
    reassignedSheets,
  });
}

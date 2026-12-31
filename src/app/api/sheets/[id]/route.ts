// src/app/api/sheets/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";
import { buildProblemIdFromAnyUrl } from "@/lib/codeforces";
import { refreshStandings } from "@/lib/standings-cache";
import { badProblemLink, updateSheetSchema } from "@/lib/validations/sheet";
import { moveSheetXpTx } from "@/lib/xp-engine";

/** The same problem behind two shapes of its link is still one problem. */
const problemKey = (url: string) => buildProblemIdFromAnyUrl(url) ?? url;

// PATCH /api/sheets/[id] - Admin and Scientific. The title, level, season, description and problems.
export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManage(session.user.role, "sheets")) {
    return NextResponse.json({ error: "Only Admin and Scientific may edit sheets" }, { status: 403 });
  }

  const parsed = updateSheetSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { title, description, level, camp, addTasks, removeTaskIds } = parsed.data;
  const badLink = badProblemLink(addTasks);
  if (badLink) return NextResponse.json({ error: badLink }, { status: 400 });

  try {
    const existing = await prisma.sheet.findUnique({
      where: { id: params.id },
      select: {
        camp: true,
        tasks: {
          select: {
            id: true,
            title: true,
            problemUrl: true,
            order: true,
            _count: { select: { progress: { where: { isCompleted: true } } } },
          },
        },
      },
    });
    if (!existing) return NextResponse.json({ error: "Sheet not found" }, { status: 404 });

    // XP for a tick hangs on the problem's own row: taking the row away and importing the
    // problem again later would pay for the same solve twice.
    const ticked = existing.tasks.find((t) => removeTaskIds.includes(t.id) && t._count.progress > 0);
    if (ticked) {
      const n = ticked._count.progress;
      return NextResponse.json(
        { error: `"${ticked.title}" is already solved by ${n} ${n === 1 ? "trainee" : "trainees"}, so it stays in the sheet.` },
        { status: 409 }
      );
    }

    const kept = existing.tasks.filter((t) => !removeTaskIds.includes(t.id));
    const listed = new Set(kept.map((t) => problemKey(t.problemUrl)));
    for (const task of addTasks) {
      const key = problemKey(task.problemUrl);
      if (listed.has(key)) {
        return NextResponse.json({ error: `"${task.title}" is already in the sheet.` }, { status: 409 });
      }
      listed.add(key);
    }

    const next = Math.max(-1, ...existing.tasks.map((t) => t.order)) + 1;
    const sheet = await prisma.$transaction(async (tx) => {
      // Asked again here: a coach may have ticked it a moment ago.
      await tx.task.deleteMany({
        where: { sheetId: params.id, id: { in: removeTaskIds }, progress: { none: { isCompleted: true } } },
      });
      if (camp !== existing.camp) await moveSheetXpTx(tx, params.id, camp);
      return tx.sheet.update({
        where: { id: params.id },
        data: {
          title,
          level,
          camp,
          description: description?.trim() || null,
          tasks: { create: addTasks.map((task, i) => ({ ...task, order: next + i })) },
        },
        include: { tasks: { orderBy: { order: "asc" } } },
      });
    });
    if (camp !== existing.camp) refreshStandings();

    revalidatePath("/", "layout");
    revalidatePath("/trainee/roadmap");
    revalidatePath("/admin");
    revalidatePath("/trainee");

    return NextResponse.json({ sheet });
  } catch (error) {
    console.error("Error editing a sheet:", error);
    return NextResponse.json({ error: "The sheet was not saved." }, { status: 500 });
  }
}

// DELETE /api/sheets/[id] - Admin and Scientific
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canManage(session.user.role, "sheets")) {
    return NextResponse.json(
      { error: "Forbidden — Admin or Scientific privileges required to remove sheets" },
      { status: 403 }
    );
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Sheet ID is required" }, { status: 400 });
  }

  try {
    const existing = await prisma.sheet.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Sheet not found" }, { status: 404 });
    }

    await prisma.sheet.delete({
      where: { id },
    });

    revalidatePath("/", "layout");
    revalidatePath("/trainee/roadmap");
    revalidatePath("/admin");
    revalidatePath("/trainee");

    return NextResponse.json({ success: true, removedId: id });
  } catch (error: any) {
    console.error("Error removing sheet:", error);
    return NextResponse.json(
      { error: "Failed to delete sheet from database" },
      { status: 500 }
    );
  }
}

// src/app/api/tasks/[taskId]/progress/route.ts
// Admin and Scientific: a coach marks a sheet task solved (or unsolved) on behalf
// of a trainee. Codeforces tasks are excluded — their completion comes only from
// synced AC submissions.

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Platform } from "@prisma/client";
import { canManage, isTrainee } from "@/lib/roles";
import { awardFinishedSheetsTx, isChallengeTask, markSheetTaskTx } from "@/lib/xp-engine";

const bodySchema = z.object({
  isCompleted: z.boolean(),
  targetUserId: z.string().min(1),
});

export async function PATCH(request: NextRequest, props: { params: Promise<{ taskId: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManage(session.user.role, "sheets")) {
    return NextResponse.json(
      { error: "Forbidden — only Admin or Scientific can mark problems solved" },
      { status: 403 }
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { isCompleted, targetUserId } = parsed.data;

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, name: true, role: true, squadId: true },
  });
  if (!target) return NextResponse.json({ error: "Trainee not found" }, { status: 404 });

  // Only people who train here have a sheet to tick, and a coach does not mark
  // his own: XP is paid by this route, so both lines keep the ledger honest.
  if (!isTrainee(target)) {
    return NextResponse.json(
      { error: "Sheet progress is tracked for trainees only." },
      { status: 400 }
    );
  }
  if (target.id === session.user.id) {
    return NextResponse.json(
      { error: "You cannot mark a task for your own account." },
      { status: 403 }
    );
  }

  const task = await prisma.task.findUnique({
    where: { id: params.taskId },
    include: { sheet: { select: { id: true, title: true, camp: true } } },
  });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  // Codeforces tasks are auto-tracked: "solved" is derived from a real, synced
  // AC submission (see /api/sheets), never from a manual click.
  if (task.platform === Platform.CODEFORCES) {
    return NextResponse.json(
      {
        error: `${target.name}'s solves on Codeforces problems come from the handle sync — ask them to solve it there and re-sync.`,
      },
      { status: 400 }
    );
  }

  const xpDelta = await prisma.$transaction(async (tx) => {
    const tick = await markSheetTaskTx(tx, {
      userId: target.id,
      sheetId: task.sheet.id,
      sheetTitle: task.sheet.title,
      camp: task.sheet.camp,
      taskId: task.id,
      taskTitle: task.title,
      isChallenge: isChallengeTask(task.title),
      isCompleted,
    });
    return tick + (await awardFinishedSheetsTx(tx, target.id, [task.sheet.id]));
  });

  revalidatePath("/", "layout");
  revalidatePath("/trainee");
  refreshStandings();

  return NextResponse.json({ xpDelta });
}

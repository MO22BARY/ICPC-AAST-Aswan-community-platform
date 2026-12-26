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
import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { awardSheetTaskProgressTx, isChallengeTask } from "@/lib/xp-engine";

const bodySchema = z.object({
  isCompleted: z.boolean(),
  targetUserId: z.string().min(1),
});

export async function PATCH(request: NextRequest, { params }: { params: { taskId: string } }) {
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
    include: {
      sheet: {
        include: {
          tasks: {
            include: { progress: { where: { userId: target.id } } },
            orderBy: { order: "asc" },
          },
        },
      },
    },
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

  // Completion is measured over the whole sheet, the same way the Codeforces
  // sync measures it, so the +50 bonus can't fire at two different thresholds.
  const sheetTasks = task.sheet.tasks;
  const cfProblemIds = sheetTasks
    .map((t) => (t.platform === Platform.CODEFORCES ? buildProblemIdFromUrl(t.problemUrl) : null))
    .filter((id): id is string => id !== null);

  const solvedCfProblemIds = cfProblemIds.length
    ? new Set(
        (
          await prisma.submission.findMany({
            where: {
              userId: target.id,
              platform: Platform.CODEFORCES,
              problemId: { in: cfProblemIds },
            },
            select: { problemId: true },
          })
        ).map((row) => row.problemId)
      )
    : new Set<string>();

  // A CF task with an unparseable URL can never be solved or ticked, so it is
  // excluded from the sheet's totals rather than blocking its completion.
  const countedTasks = sheetTasks.filter(
    (t) => t.platform !== Platform.CODEFORCES || buildProblemIdFromUrl(t.problemUrl) !== null
  );
  const solvedCount = countedTasks.filter((t) => {
    if (t.id === task.id) return isCompleted;
    if (t.platform === Platform.CODEFORCES) {
      return solvedCfProblemIds.has(buildProblemIdFromUrl(t.problemUrl)!);
    }
    return t.progress[0]?.isCompleted ?? false;
  }).length;

  // Progress row and XP are written together: a tick with no ledger row behind
  // it is exactly the "checked but never paid" state this route used to produce.
  const { progress, xpDelta } = await prisma.$transaction(async (tx) => {
    const progress = await tx.taskProgress.upsert({
      where: { userId_taskId: { userId: target.id, taskId: task.id } },
      update: {
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
      create: {
        userId: target.id,
        taskId: task.id,
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
    });

    const award = await awardSheetTaskProgressTx(tx, {
      userId: target.id,
      sheetId: task.sheet.id,
      sheetTitle: task.sheet.title,
      taskId: task.id,
      taskTitle: task.title,
      isChallenge: isChallengeTask(task.title),
      isCompleted,
      totalProblemsInSheet: countedTasks.length,
      solvedProblemsInSheet: solvedCount,
    });

    const xpDelta =
      (award.progressResult?.transaction.amount ?? 0) +
      (award.completionResult?.transaction.amount ?? 0);

    return { progress, xpDelta };
  });

  revalidatePath("/", "layout");
  revalidatePath("/trainee");
  refreshStandings();

  return NextResponse.json({ progress, xpDelta });
}

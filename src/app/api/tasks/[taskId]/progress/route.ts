// src/app/api/tasks/[taskId]/progress/route.ts
// Manual completion toggle for VJUDGE/INTERNAL sheet tasks. Codeforces tasks
// are excluded — their completion comes only from synced AC submissions.

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Platform, Role } from "@prisma/client";
import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { deriveSquadLevel } from "@/lib/squad-level";
import { awardSheetTaskProgressTx, isChallengeTask } from "@/lib/xp-engine";

const bodySchema = z.object({ isCompleted: z.boolean() });

export async function PATCH(request: NextRequest, { params }: { params: { taskId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const task = await prisma.task.findUnique({
    where: { id: params.taskId },
    include: {
      sheet: {
        include: {
          tasks: {
            include: { progress: { where: { userId: session.user.id } } },
            orderBy: { order: "asc" },
          },
        },
      },
    },
  });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  // A trainee may only touch tasks on sheets tagged with their own derived
  // level — ticking another level's sheet can never mint XP.
  if (session.user.role !== Role.ADMIN) {
    const squad = session.user.squadId
      ? await prisma.squad.findUnique({
          where: { id: session.user.squadId },
          select: { name: true },
        })
      : null;
    const traineeLevel = deriveSquadLevel(squad?.name);

    if (traineeLevel === null || task.sheet.level !== traineeLevel) {
      return NextResponse.json(
        { error: "Forbidden — this sheet is not part of your level" },
        { status: 403 }
      );
    }
  }

  // Codeforces tasks are auto-tracked: "solved" is derived from a real, synced
  // AC submission (see /api/sheets), never from a manual click. Block it here
  // too so this can't be bypassed by calling the API directly.
  if (task.platform === Platform.CODEFORCES) {
    return NextResponse.json(
      { error: "Codeforces tasks are marked done automatically once you solve them on Codeforces — solve it there, then re-sync your handle." },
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
              userId: session.user.id,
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
    if (t.id === task.id) return parsed.data.isCompleted;
    if (t.platform === Platform.CODEFORCES) {
      return solvedCfProblemIds.has(buildProblemIdFromUrl(t.problemUrl)!);
    }
    return t.progress[0]?.isCompleted ?? false;
  }).length;

  // Progress row and XP are written together: a tick with no ledger row behind
  // it is exactly the "checked but never paid" state this route used to produce.
  const { progress, xpDelta } = await prisma.$transaction(async (tx) => {
    const progress = await tx.taskProgress.upsert({
      where: { userId_taskId: { userId: session.user.id, taskId: task.id } },
      update: {
        isCompleted: parsed.data.isCompleted,
        completedAt: parsed.data.isCompleted ? new Date() : null,
      },
      create: {
        userId: session.user.id,
        taskId: task.id,
        isCompleted: parsed.data.isCompleted,
        completedAt: parsed.data.isCompleted ? new Date() : null,
      },
    });

    const award = await awardSheetTaskProgressTx(tx, {
      userId: session.user.id,
      sheetId: task.sheet.id,
      sheetTitle: task.sheet.title,
      taskId: task.id,
      taskTitle: task.title,
      isChallenge: isChallengeTask(task.title),
      isCompleted: parsed.data.isCompleted,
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
  revalidatePath("/scoreboard");

  return NextResponse.json({ progress, xpDelta });
}

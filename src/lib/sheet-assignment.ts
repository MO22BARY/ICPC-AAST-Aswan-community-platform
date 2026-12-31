// src/lib/sheet-assignment.ts
// The single place that answers "which Codeforces problems is this trainee
// assigned?" — the set of CF task problem ids on the sheets that are theirs
// (`loadTrainingScope`, the same rule /api/sheets and the solve sync use).
// Anything outside this set is public Codeforces activity and must not be
// counted as community progress.
import { prisma } from "@/lib/prisma";
import { Platform } from "@prisma/client";
import { buildProblemIdFromAnyUrl, buildProblemIdFromUrl } from "@/lib/codeforces";
import type { ScopePart } from "@/lib/training-scope";

export async function loadAssignedProblemIds(parts: ScopePart[]): Promise<string[]> {
  const tasks = await prisma.task.findMany({
    where: { platform: Platform.CODEFORCES, sheet: { OR: parts } },
    select: { problemUrl: true },
  });
  return [...new Set(tasks.flatMap((task) => buildProblemIdFromUrl(task.problemUrl) ?? []))];
}

/**
 * Codeforces problems on this trainee's sheets that a coach ticked by hand.
 * Group-sheet tasks are stored as INTERNAL because the public API cannot see
 * private-group solves, so a tick is the only record that they happened — an
 * activity view built from submissions alone would look empty forever.
 */
export async function loadTickedCfSolves(
  userId: string,
  parts: ScopePart[]
): Promise<
  {
    taskId: string;
    problemId: string;
    problemName: string;
    problemUrl: string;
    problemRating: number | null;
    solvedAt: Date;
  }[]
> {
  const tasks = await prisma.task.findMany({
    where: { sheet: { OR: parts }, progress: { some: { userId, isCompleted: true } } },
    select: {
      id: true,
      title: true,
      problemUrl: true,
      rating: true,
      progress: { where: { userId }, select: { isCompleted: true, completedAt: true } },
    },
  });

  const ticks: {
    taskId: string;
    problemId: string;
    problemName: string;
    problemUrl: string;
    problemRating: number | null;
    solvedAt: Date;
  }[] = [];
  for (const task of tasks) {
    const problemId = buildProblemIdFromAnyUrl(task.problemUrl);
    const solvedAt = task.progress.find((p) => p.isCompleted)?.completedAt;
    if (!problemId || !solvedAt) continue;
    ticks.push({
      taskId: task.id,
      problemId,
      problemName: task.title,
      problemUrl: task.problemUrl,
      problemRating: task.rating,
      solvedAt,
    });
  }
  return ticks;
}

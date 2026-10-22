// src/lib/sheet-assignment.ts
// The single place that answers "which Codeforces problems is this trainee
// assigned?" — the set of CF task problem ids on sheets tagged with the
// trainee's derived level (same rule /api/sheets and the solve sync use).
// Anything outside this set is public Codeforces activity and must not be
// counted as community progress.
import { prisma } from "@/lib/prisma";
import { Platform } from "@prisma/client";
import { buildProblemIdFromAnyUrl, buildProblemIdFromUrl } from "@/lib/codeforces";
import { deriveSquadLevel } from "@/lib/squad-level";

/** The level a trainee is assigned to, inferred from their squad name. */
async function loadUserLevel(userId: string): Promise<number | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { squad: { select: { name: true } } },
  });
  return deriveSquadLevel(user?.squad?.name);
}

/** Map of sheet level -> every CF problem id assigned at that level. */
export async function loadProblemIdsByLevel(): Promise<Map<number, Set<string>>> {
  const sheets = await prisma.sheet.findMany({
    where: { tasks: { some: { platform: Platform.CODEFORCES } } },
    select: { level: true, tasks: { where: { platform: Platform.CODEFORCES }, select: { problemUrl: true } } },
  });

  const byLevel = new Map<number, Set<string>>();
  for (const sheet of sheets) {
    if (sheet.level == null) continue;
    const ids = byLevel.get(sheet.level) ?? new Set<string>();
    for (const task of sheet.tasks) {
      const problemId = buildProblemIdFromUrl(task.problemUrl);
      if (problemId) ids.add(problemId);
    }
    byLevel.set(sheet.level, ids);
  }
  return byLevel;
}

export async function loadAssignedProblemIds(userId: string): Promise<string[]> {
  const level = await loadUserLevel(userId);
  if (level === null) return [];

  const byLevel = await loadProblemIdsByLevel();
  return [...(byLevel.get(level) ?? [])];
}

/**
 * Codeforces problems at this trainee's level that a coach ticked by hand.
 * Group-sheet tasks are stored as INTERNAL because the public API cannot see
 * private-group solves, so a tick is the only record that they happened — an
 * activity view built from submissions alone would look empty forever.
 */
export async function loadTickedCfSolves(
  userId: string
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
  const level = await loadUserLevel(userId);
  if (level === null) return [];

  const tasks = await prisma.task.findMany({
    where: { sheet: { level }, progress: { some: { userId, isCompleted: true } } },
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

/**
 * The batch shape of `loadTickedCfSolves`, for a whole roster at once. The
 * standings count solves for every trainee in one request, so calling the
 * per-user helper there would be one query per trainee.
 *
 * These ticks are not optional detail: group-sheet tasks are stored as INTERNAL
 * because the public API cannot see private-group solves, so a tick is often the
 * ONLY record that a problem was solved.
 */
export async function loadTickedCfProblemIdsByUser(
  levelsByUserId: Map<string, number | null>,
  // A short standings feed (the community sidebar asks for five) should not read
  // every tick of every trainee just to report five rows.
  onlyUserIds?: string[]
): Promise<Map<string, Set<string>>> {
  const ticksByUser = new Map<string, Set<string>>();
  const levels = [
    ...new Set([...levelsByUserId.values()].filter((level): level is number => level !== null)),
  ];
  if (levels.length === 0) return ticksByUser;

  const tasks = await prisma.task.findMany({
    where: {
      sheet: { level: { in: levels } },
      progress: {
        some: { isCompleted: true, ...(onlyUserIds ? { userId: { in: onlyUserIds } } : {}) },
      },
    },
    select: {
      problemUrl: true,
      sheet: { select: { level: true } },
      progress: {
        where: { isCompleted: true, ...(onlyUserIds ? { userId: { in: onlyUserIds } } : {}) },
        select: { userId: true, completedAt: true },
      },
    },
  });

  for (const task of tasks) {
    const problemId = buildProblemIdFromAnyUrl(task.problemUrl);
    if (!problemId) continue;
    for (const row of task.progress) {
      // A tick counts only for the cohort its sheet belongs to, and only when it
      // really carries a completion time — the two guards the per-user helper
      // applies with its `sheet: { level }` filter and its solvedAt check.
      if (!row.completedAt || levelsByUserId.get(row.userId) !== task.sheet.level) continue;
      const ids = ticksByUser.get(row.userId) ?? new Set<string>();
      ids.add(problemId);
      ticksByUser.set(row.userId, ids);
    }
  }
  return ticksByUser;
}

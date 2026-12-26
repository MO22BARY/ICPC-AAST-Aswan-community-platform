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
 * How many assigned problems each trainee has solved, for a whole roster at once. The
 * database counts, so a season of solves never travels here just to be counted.
 *
 * With no dates, coach ticks count too: group-sheet tasks are stored as INTERNAL because
 * the public API cannot see private-group solves, so a tick is often the ONLY record that
 * a problem was solved. A problem both synced and ticked counts once.
 */
export async function countSolvesByUser(
  levelByUserId: Map<string, number | null>,
  dates?: { gte?: Date; lt?: Date }
): Promise<Map<string, number>> {
  const solves = new Map<string, number>();
  const usersByLevel = new Map<number, string[]>();
  for (const [userId, level] of levelByUserId) {
    if (level !== null) usersByLevel.set(level, [...(usersByLevel.get(level) ?? []), userId]);
  }
  if (usersByLevel.size === 0) return solves;

  const tasks = await prisma.task.findMany({
    where: { sheet: { level: { in: [...usersByLevel.keys()] } }, ...(dates ? { platform: Platform.CODEFORCES } : {}) },
    select: { id: true, problemUrl: true, platform: true, sheet: { select: { level: true } } },
  });

  for (const [level, userIds] of usersByLevel) {
    const ofLevel = tasks.filter((t) => t.sheet.level === level);
    const synced = ofLevel.flatMap((t) => (t.platform === Platform.CODEFORCES && buildProblemIdFromUrl(t.problemUrl)) || []);
    const ticked = dates
      ? []
      : ofLevel.flatMap((t) => {
          const problemId = buildProblemIdFromAnyUrl(t.problemUrl);
          return problemId ? [{ taskId: t.id, problemId }] : [];
        });
    if (!synced.length && !ticked.length) continue;

    const rows = await prisma.$queryRaw<{ userId: string; solved: number }[]>`
      SELECT "userId", COUNT(DISTINCT "problemId")::int AS solved
      FROM (
        SELECT "userId", "problemId" FROM "Submission"
        WHERE "problemId" = ANY(${synced}) AND "userId" = ANY(${userIds})
          AND "solvedAt" >= ${dates?.gte ?? new Date(0)} AND "solvedAt" < ${dates?.lt ?? new Date(8.64e13)}
        UNION ALL
        SELECT p."userId", t."problemId" FROM "TaskProgress" p
        JOIN UNNEST(${ticked.map((t) => t.taskId)}::text[], ${ticked.map((t) => t.problemId)}::text[]) AS t("taskId", "problemId")
          ON t."taskId" = p."taskId"
        WHERE p."isCompleted" AND p."completedAt" IS NOT NULL AND p."userId" = ANY(${userIds})
      ) AS solved
      GROUP BY "userId"`;
    for (const row of rows) solves.set(row.userId, row.solved);
  }
  return solves;
}

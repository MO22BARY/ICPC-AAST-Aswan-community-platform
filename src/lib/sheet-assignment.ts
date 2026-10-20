// src/lib/sheet-assignment.ts
// The single place that answers "which Codeforces problems is this trainee
// assigned?" — the set of CF task problem ids on sheets tagged with the
// trainee's derived level (same rule /api/sheets and the solve sync use).
// Anything outside this set is public Codeforces activity and must not be
// counted as community progress.
import { prisma } from "@/lib/prisma";
import { Platform } from "@prisma/client";
import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { deriveSquadLevel } from "@/lib/squad-level";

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
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { squad: { select: { name: true } } },
  });
  const level = deriveSquadLevel(user?.squad?.name);
  if (level === null) return [];

  const byLevel = await loadProblemIdsByLevel();
  return [...(byLevel.get(level) ?? [])];
}

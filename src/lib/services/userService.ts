// src/lib/services/userService.ts
// Unified Users & Trainee Data Access Service
// Single Source of Truth for Admin member management and Trainee dashboards.

import { prisma } from "@/lib/prisma";
import { traineeWhere } from "@/lib/roles";
import { loadAssignedProblemIds, loadTickedCfSolves } from "@/lib/sheet-assignment";
import { loadTrainingScope } from "@/lib/training-scope";
import { type TraineeSolve } from "@/types";

/**
 * Fetch all users for Admin management.
 */
export async function getAllUsers() {
  return prisma.user.findMany({
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      image: true,
      role: true,
      squadId: true,
      communityTitle: true,
      titleColor: true,
      cfHandle: true,
      cfRating: true,
      cfRank: true,
      cfAvatar: true,
      totalXp: true,
      isVerified: true,
      createdAt: true,
      squad: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Fetch complete dashboard data for a trainee.
 * Solve activity is scoped to the trainee's curriculum: only accepted solves of
 * problems assigned through their own sheets count — public Codeforces
 * activity outside the curriculum is ignored, matching the XP rules.
 *
 * A curriculum solve arrives two ways and both belong in the activity record:
 * a synced Codeforces submission, and a coach's tick on a private-group sheet
 * problem the public API cannot see.
 */
export async function getTraineeDashboardData(userId: string) {
  const scope = loadTrainingScope(userId);
  const [user, handle, assignedProblemIds, allUsers, presentAttendances, ledgerRows, wonDuels] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        include: { squad: true },
      }),
      prisma.platformHandle.findUnique({
        where: { userId_platform: { userId, platform: "CODEFORCES" } },
      }),
      scope.then(({ parts }) => loadAssignedProblemIds(parts)),
      prisma.user.findMany({
        // Everyone who trains here, so the dashboard rank and the public standings
        // count the same population — including staff put in a training group.
        where: traineeWhere(),
        select: { id: true, totalXp: true },
        orderBy: { totalXp: "desc" },
      }),
      prisma.attendance.findMany({
        where: { userId, present: true },
        orderBy: { markedAt: "asc" },
        select: { markedAt: true },
      }),
      prisma.xpTransaction.findMany({
        where: {
          userId,
          type: { in: ["SHEET_COMPLETION", "DAILY_PUZZLE", "HANDLE_VERIFIED"] },
        },
        orderBy: { createdAt: "asc" },
        select: { type: true, createdAt: true },
      }),
      prisma.duel.findMany({
        where: { winnerId: userId, status: "COMPLETED" },
        orderBy: { completedAt: "asc" },
        select: { completedAt: true, updatedAt: true },
      }),
    ]);

  const attendedSessions = presentAttendances.length;
  const sheetRows = ledgerRows.filter((row) => row.type === "SHEET_COMPLETION");
  const puzzleRows = ledgerRows.filter((row) => row.type === "DAILY_PUZZLE");
  const verifiedRow = ledgerRows.find((row) => row.type === "HANDLE_VERIFIED");
  const completedSheets = sheetRows.length;
  const puzzlesSolved = puzzleRows.length;
  const duelWins = wonDuels.length;
  const achievementTimestamps = {
    firstSheetCompletedAt: sheetRows[0]?.createdAt ?? null,
    firstPuzzleSolvedAt: puzzleRows[0]?.createdAt ?? null,
    fourthAttendanceAt: presentAttendances[3]?.markedAt ?? null,
    handleVerifiedAt: verifiedRow?.createdAt ?? null,
    firstDuelWinAt: wonDuels[0]?.completedAt ?? wonDuels[0]?.updatedAt ?? null,
    fifthDuelWinAt: wonDuels[4]?.completedAt ?? wonDuels[4]?.updatedAt ?? null,
  };

  const [submissions, ticks] = await Promise.all([
    prisma.submission.findMany({
      where: { userId, problemId: { in: assignedProblemIds } },
      orderBy: { solvedAt: "desc" },
      select: {
        id: true,
        problemId: true,
        problemName: true,
        problemUrl: true,
        problemRating: true,
        solvedAt: true,
      },
    }),
    scope.then(({ parts }) => loadTickedCfSolves(userId, parts)),
  ]);

  const syncedProblemIds = new Set(submissions.map((s) => s.problemId));
  const solves: TraineeSolve[] = [
    ...submissions.map((s) => ({ ...s, source: "synced" as const })),
    ...ticks
      .filter((t) => !syncedProblemIds.has(t.problemId))
      .map((t) => ({
        id: t.taskId,
        problemId: t.problemId,
        problemName: t.problemName,
        problemUrl: t.problemUrl,
        problemRating: t.problemRating,
        solvedAt: t.solvedAt,
        source: "ticked" as const,
      })),
  ].sort((a, b) => b.solvedAt.getTime() - a.solvedAt.getTime());

  return {
    user,
    handle,
    solves,
    allUsers,
    attendedSessions,
    completedSheets,
    puzzlesSolved,
    duelWins,
    achievementTimestamps,
  };
}

// src/lib/services/scoreboardService.ts
// The community standings: one row per trainee for a season or for the current week.
import { prisma } from "@/lib/prisma";
import { traineeWhere } from "@/lib/roles";
import { getWinterCampCutoffUtc, getWinterCampStartDate, type ScoreboardSeason } from "@/lib/season";
import { labDayRangeUtc, labWeekStart } from "@/lib/server-time";
import { getXpBucketsByUser } from "@/lib/services/xpService";
import { countSolvesByUser } from "@/lib/sheet-assignment";
import { deriveSquadLevel } from "@/lib/squad-level";
import { keepStandings } from "@/lib/standings-cache";

const MAX_ROWS = 1000;

/** `weekStart` is the Saturday the week opened on, or null for a season. */
async function readScoreboard(season: ScoreboardSeason, weekStart: string | null) {
  const winterCampStartDate = await getWinterCampStartDate();
  const cutoff = getWinterCampCutoffUtc(winterCampStartDate);
  const dateFilter: { gte?: Date; lt?: Date } | undefined = weekStart
    ? { gte: labDayRangeUtc(weekStart).start }
    : cutoff
      ? season === "previous"
        ? { lt: cutoff }
        : { gte: cutoff }
      : undefined;

  const [users, rooms, bucketsByUser] = await Promise.all([
    prisma.user.findMany({
      where: traineeWhere(),
      select: {
        id: true,
        username: true,
        name: true,
        image: true,
        role: true,
        cfHandle: true,
        cfAvatar: true,
        cfRank: true,
        cfRating: true,
        totalXp: true,
        isVerified: true,
        titleColor: true,
        squad: { select: { id: true, name: true } },
        _count: {
          select: {
            attendances: { where: { present: true, ...(dateFilter ? { markedAt: dateFilter } : {}) } },
          },
        },
      },
      orderBy: [{ totalXp: "desc" }, { name: "asc" }],
      take: MAX_ROWS,
    }),
    prisma.trainingRoom.findMany({ select: { assignedGroupId: true, name: true, roomNumber: true } }),
    getXpBucketsByUser(dateFilter),
  ]);

  const solvesByUser = await countSolvesByUser(
    new Map(users.map((u) => [u.id, deriveSquadLevel(u.squad?.name)])),
    dateFilter
  );
  const roomByGroupId = new Map(
    rooms.filter((room) => room.assignedGroupId).map((room) => [room.assignedGroupId, room.roomNumber || room.name])
  );

  const trainees = users.map((user) => {
    const buckets = bucketsByUser.get(user.id);
    const groupName = user.squad?.name || "Unassigned";
    return {
      ...user,
      // Inside a season or a week the total is what the ledger paid in it.
      totalXp: dateFilter ? Math.max(0, buckets?.totalXp ?? 0) : user.totalXp,
      group: groupName,
      squad: groupName,
      room: roomByGroupId.get(user.squad?.id ?? "") ?? "Unassigned",
      level: deriveSquadLevel(user.squad?.name),
      cfHandle: user.cfHandle || "",
      cfAvatar: user.cfAvatar || "",
      cfRank: user.cfRank || "Unrated",
      cfRating: user.cfRating ?? null,
      attendanceXp: buckets?.attendanceXp ?? 0,
      sheetsXp: buckets?.sheetsXp ?? 0,
      contestsXp: buckets?.contestsXp ?? 0,
      dailyPuzzleXp: buckets?.dailyPuzzleXp ?? 0,
      learningHubXp: buckets?.learningHubXp ?? 0,
      sessionsAttended: user._count.attendances,
      sheetsCompleted: buckets?.sheetsCompleted ?? 0,
      contestsJoined: buckets?.contestsJoined ?? 0,
      puzzlesSolved: buckets?.puzzlesSolved ?? 0,
      materialsChecked: buckets?.materialsChecked ?? 0,
      solvesCount: solvesByUser.get(user.id) ?? 0,
    };
  });
  if (dateFilter) trainees.sort((a, b) => b.totalXp - a.totalXp || a.name.localeCompare(b.name));

  return {
    // The week lists who scored in it; the seasons list everyone who trains here.
    trainees: weekStart ? trainees.filter((t) => t.totalXp > 0) : trainees,
    season,
    winterCampStartDate,
    weekStartDate: weekStart,
  };
}

const keptScoreboard = keepStandings("scoreboard-1", readScoreboard);

/** A new week is a new board, so nobody opens Saturday on last week's names. */
export const getScoreboard = (season: ScoreboardSeason) =>
  keptScoreboard(season, season === "week" ? labWeekStart() : null);

const keptStartDate = keepStandings("camp-start-1", getWinterCampStartDate);

/** The season being played now: the board opens on 2026 until the camp's first midnight in Cairo. */
export async function getCurrentSeason(now = new Date()): Promise<ScoreboardSeason> {
  const cutoff = getWinterCampCutoffUtc(await keptStartDate());
  return cutoff && now < cutoff ? "previous" : "winter";
}

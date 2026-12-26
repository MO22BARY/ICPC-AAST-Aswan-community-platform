// src/lib/services/scoreboardService.ts
// The community standings: one row per trainee for a season or for the current week.
import { prisma } from "@/lib/prisma";
import { type TraineeMasterRecord } from "@/lib/master-plan-data";
import { traineeWhere } from "@/lib/roles";
import { getWinterCampCutoffUtc, getWinterCampStartDate, type ScoreboardSeason } from "@/lib/season";
import { labDayRangeUtc, labWeekStart } from "@/lib/server-time";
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

  const [users, paid] = await Promise.all([
    prisma.user.findMany({
      where: traineeWhere(),
      select: {
        id: true,
        username: true,
        name: true,
        image: true,
        cfHandle: true,
        cfAvatar: true,
        cfRating: true,
        totalXp: true,
        titleColor: true,
        squad: { select: { name: true } },
      },
      orderBy: [{ totalXp: "desc" }, { name: "asc" }],
      take: MAX_ROWS,
    }),
    // Inside a season or a week the total is what the ledger paid in it.
    dateFilter
      ? prisma.xpTransaction.groupBy({
          by: ["userId"],
          where: { createdAt: dateFilter },
          _sum: { amount: true },
        })
      : [],
  ]);
  const paidTo = new Map(paid.map((row) => [row.userId, row._sum.amount ?? 0]));

  const trainees = users.map(
    ({ squad, ...user }): TraineeMasterRecord => ({
      ...user,
      totalXp: dateFilter ? Math.max(0, paidTo.get(user.id) ?? 0) : user.totalXp,
      group: squad?.name || "Unassigned",
      level: deriveSquadLevel(squad?.name),
      cfHandle: user.cfHandle || "",
      cfAvatar: user.cfAvatar || "",
    })
  );
  if (dateFilter) trainees.sort((a, b) => b.totalXp - a.totalXp || a.name.localeCompare(b.name));

  return {
    // The week lists who scored in it; the seasons list everyone who trains here.
    trainees: weekStart ? trainees.filter((t) => t.totalXp > 0) : trainees,
    season,
    winterCampStartDate,
    weekStartDate: weekStart,
  };
}

const keptScoreboard = keepStandings("scoreboard-2", readScoreboard);

/** A new week is a new board, so nobody opens Saturday on last week's names. */
export const getScoreboard = (season: ScoreboardSeason) =>
  keptScoreboard(season, season === "week" ? labWeekStart() : null);

const keptStartDate = keepStandings("camp-start-1", getWinterCampStartDate);

/** The season being played now: the board opens on 2026 until the camp's first midnight in Cairo. */
export async function getCurrentSeason(now = new Date()): Promise<ScoreboardSeason> {
  const cutoff = getWinterCampCutoffUtc(await keptStartDate());
  return cutoff && now < cutoff ? "previous" : "winter";
}

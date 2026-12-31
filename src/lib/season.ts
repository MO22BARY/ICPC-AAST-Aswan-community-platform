// src/lib/season.ts
// Admin-managed Winter Camp scoreboard season cutoff.
//
// XP is never deleted or reset on User. Instead, the ledger (`XpTransaction`)
// is partitioned by Cairo midnight of `winter_camp_start_date`:
//   - "winter"   -> XP earned on or after the cutoff, except on sheets and materials from
//                   before it (`pastSeason`): those pay the total only
//   - "previous" -> frozen standings from before the cutoff
// "week" stands apart from the cutoff: XP earned since the lab week opened on Saturday.
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isCalendarDate, labDayRangeUtc } from "@/lib/server-time";

export const WINTER_CAMP_START_KEY = "winter_camp_start_date";
export type ScoreboardSeason = "winter" | "previous" | "week";

export function isValidSeasonDate(value: string | null | undefined): value is string {
  return typeof value === "string" && isCalendarDate(value.trim());
}

export async function getWinterCampStartDate(): Promise<string | null> {
  try {
    const row = await prisma.platformSetting.findUnique({
      where: { key: WINTER_CAMP_START_KEY },
      select: { value: true },
    });
    if (row && isValidSeasonDate(row.value)) {
      return row.value.trim();
    }
    if (row) return null;
  } catch (err) {
    // Gracefully handle deployments where the PlatformSetting migration hasn't run yet.
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2021")) {
      console.warn("[SEASON_SETTING_READ_WARN]", err);
    }
  }

  const fromEnv = process.env.WINTER_CAMP_START_DATE;
  return isValidSeasonDate(fromEnv) ? fromEnv.trim() : null;
}

/** Cairo midnight UTC instant for the Winter Camp start date, or null when unset. */
export function getWinterCampCutoffUtc(dateStr: string | null): Date | null {
  if (!isValidSeasonDate(dateStr)) return null;
  return labDayRangeUtc(dateStr).start;
}

/**
 * The ledger rows a board adds up; undefined when it shows the total itself. Once the camp
 * starts, a sheet or material from before it pays the total and no board.
 */
export function boardXp(
  season: ScoreboardSeason,
  cutoff: Date | null,
  weekStart: Date | null
): Prisma.XpTransactionWhereInput | undefined {
  const onBoards = cutoff ? { NOT: { pastSeason: true, createdAt: { gte: cutoff } } } : {};
  if (weekStart) return { createdAt: { gte: weekStart }, ...onBoards };
  if (!cutoff) return undefined;
  return season === "previous" ? { createdAt: { lt: cutoff } } : { createdAt: { gte: cutoff }, ...onBoards };
}

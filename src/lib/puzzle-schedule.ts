// src/lib/puzzle-schedule.ts
import { cairoDayDate, dayKeyOf } from "@/lib/server-time";

/** Days staff see at once, today included. */
export const DAYS_SHOWN = 7;
/** How far ahead a puzzle can be written. */
export const MAX_DAYS_AHEAD = 14;
export const ARCHIVE_PAGE = 10;

/** Today and the lab days after it, as "YYYY-MM-DD". */
export function scheduleDays(count: number, now: Date = new Date()): string[] {
  const day = cairoDayDate(now);
  return Array.from({ length: count }, () => {
    const key = dayKeyOf(day);
    day.setDate(day.getDate() + 1);
    return key;
  });
}

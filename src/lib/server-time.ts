// src/lib/server-time.ts
/**
 * Server Time Utility - Fixed UTC+3
 * Standard for Codeforces regional community platform (AASTMT Aswan)
 */

export const SERVER_UTC_OFFSET_HOURS = 3;
export const SERVER_UTC_OFFSET_MS = SERVER_UTC_OFFSET_HOURS * 60 * 60 * 1000;

/**
 * Returns a Date object shifted to represent UTC+3 wall-clock time
 */
export function getServerTimeDate(baseDate: Date = new Date()): Date {
  const utcMs = baseDate.getTime() + baseDate.getTimezoneOffset() * 60 * 1000;
  return new Date(utcMs + SERVER_UTC_OFFSET_MS);
}

/**
 * Formats time string in UTC+3 (e.g. "15:45:02 UTC+3" or "Oct/09/2026 15:45:02 UTC+3")
 */
export function formatServerTime(
  baseDate: Date = new Date(),
  options?: { includeDate?: boolean }
): string {
  const d = getServerTimeDate(baseDate);
  const pad = (n: number) => n.toString().padStart(2, "0");
  const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} UTC+3`;

  if (options?.includeDate) {
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = months[d.getMonth()];
    const day = pad(d.getDate());
    const year = d.getFullYear();
    return `${month}/${day}/${year} ${timeStr}`;
  }

  return timeStr;
}

/**
 * The UTC+3 calendar day as a Date frozen at local noon.
 * Noon keeps `setDate` arithmetic immune to daylight-saving jumps, so callers can
 * walk a range of days without drifting a date. Use with `dayKeyOf` only — the
 * fields are already shifted, so re-shifting would move them again.
 */
export function cairoDayDate(baseDate: Date = new Date()): Date {
  const d = getServerTimeDate(baseDate);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
}

/**
 * Cairo calendar day as "YYYY-MM-DD" — the form value attendance pickers use,
 * and the key activity charts bucket solves by.
 */
export function cairoDateString(baseDate: Date = new Date()): string {
  const d = cairoDayDate(baseDate);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" for a Date already produced by `cairoDayDate`. */
export function dayKeyOf(dayDate: Date): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${dayDate.getFullYear()}-${pad(dayDate.getMonth() + 1)}-${pad(dayDate.getDate())}`;
}

/**
 * Calculates remaining time until midnight in UTC+3 timezone
 */
export function getTimeUntilUtc3Midnight(baseDate: Date = new Date()): {
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
} {
  const serverNow = getServerTimeDate(baseDate);
  const nextMidnight = new Date(serverNow);
  nextMidnight.setHours(24, 0, 0, 0);

  const diffMs = Math.max(0, nextMidnight.getTime() - serverNow.getTime());
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

  const pad = (n: number) => n.toString().padStart(2, "0");
  return {
    hours,
    minutes,
    seconds,
    formatted: `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`,
  };
}

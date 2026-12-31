// src/lib/server-time.ts
/**
 * The lab clock: Cairo civil time, DST included. Every day a member sees —
 * attendance, the puzzle countdown, activity charts, room sessions — is
 * measured here, never on the viewer's browser and never on the timezone of
 * the host that rendered the page.
 *
 * Egypt runs UTC+2 in winter and UTC+3 from the last Friday of April to the
 * last Friday of October, so the offset is looked up per instant instead of
 * being hard-coded.
 */

const LAB_TIME_ZONE = "Africa/Cairo";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface LabClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const labClockFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: LAB_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Cairo wall-clock fields for an instant, read from the IANA zone rather than a constant. */
export function labClockParts(at: Date): LabClockParts {
  const fields: Record<string, string> = {};
  for (const part of labClockFormatter.formatToParts(at)) {
    if (part.type !== "literal") fields[part.type] = part.value;
  }
  return {
    year: Number(fields.year),
    month: Number(fields.month),
    day: Number(fields.day),
    hour: Number(fields.hour),
    minute: Number(fields.minute),
    second: Number(fields.second),
  };
}

/** Cairo's civil offset at this instant: +2 in winter, +3 while DST is on. */
export function labOffsetHours(at: Date = new Date()): number {
  const p = labClockParts(at);
  const wallClockAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((wallClockAsUtc - Math.floor(at.getTime() / 1000) * 1000) / HOUR_MS);
}

function labOffsetMs(at: Date = new Date()): number {
  return labOffsetHours(at) * HOUR_MS;
}

/** The suffix every clock in the UI carries, e.g. "UTC+2". */
export function labOffsetLabel(at: Date = new Date()): string {
  return `UTC+${labOffsetHours(at)}`;
}

/**
 * A Date whose LOCAL fields read as the Cairo wall clock — so `getHours()`,
 * `getDate()` and friends give lab time on any host. Its UTC fields are
 * meaningless; use `labDayRangeUtc` when an instant is needed.
 */
export function getServerTimeDate(baseDate: Date = new Date()): Date {
  const p = labClockParts(baseDate);
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/**
 * Formats lab time, e.g. "15:45:02 UTC+2", or "Oct/31/2026 15:45:02 UTC+2" with
 * `includeDate`. The offset suffix follows DST, so it never states a lie.
 */
export function formatServerTime(
  baseDate: Date = new Date(),
  options?: { includeDate?: boolean }
): string {
  const p = labClockParts(baseDate);
  const pad = (n: number) => n.toString().padStart(2, "0");
  const timeStr = `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)} ${labOffsetLabel(baseDate)}`;

  if (options?.includeDate) {
    return `${MONTHS[p.month - 1]}/${pad(p.day)}/${p.year} ${timeStr}`;
  }

  return timeStr;
}

/**
 * The lab calendar day as a Date frozen at noon. Noon keeps `setDate` arithmetic
 * immune to the daylight-saving jump (which happens at midnight), so callers can
 * walk a range of days without drifting a date. Use with `dayKeyOf` only — the
 * fields are already shifted, so re-shifting would move them again.
 */
export function cairoDayDate(baseDate: Date = new Date()): Date {
  const d = getServerTimeDate(baseDate);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
}

/**
 * Lab calendar day as "YYYY-MM-DD" — the form value attendance pickers use,
 * and the key activity charts bucket solves by.
 */
export function cairoDateString(baseDate: Date = new Date()): string {
  const d = cairoDayDate(baseDate);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The Saturday that opened the lab's current week, as "YYYY-MM-DD". */
export function labWeekStart(baseDate: Date = new Date()): string {
  const d = cairoDayDate(baseDate);
  d.setDate(d.getDate() - ((d.getDay() + 1) % 7));
  return dayKeyOf(d);
}

/** "YYYY-MM-DD" for a Date already produced by `cairoDayDate`. */
export function dayKeyOf(dayDate: Date): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${dayDate.getFullYear()}-${pad(dayDate.getMonth() + 1)}-${pad(dayDate.getDate())}`;
}

/** The instant a lab-calendar day begins. Noon is used to read the offset, because
 * Egypt switches clocks at midnight and noon is unambiguous. */
function labDayStartUtc(year: number, month: number, day: number): Date {
  const offsetAtNoon = labOffsetMs(new Date(Date.UTC(year, month - 1, day, 12)));
  return new Date(Date.UTC(year, month - 1, day) - offsetAtNoon);
}

/** An instant as the lab clock reads it, in the shape a `datetime-local` box holds: "2027-01-16T15:30". */
export function labInputValue(at: Date): string {
  const p = labClockParts(at);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** The instant such a box means on the lab clock, wherever the person typing it is. */
export function labInputToDate(value: string): Date {
  const wallClock = new Date(`${value}Z`);
  // The offset is read twice: near a clock change the first reading is of the wrong side.
  const near = new Date(wallClock.getTime() - labOffsetMs(wallClock));
  return new Date(wallClock.getTime() - labOffsetMs(near));
}

/** "YYYY-MM-DD" naming a day that exists: 2026-02-31 is refused, not read as 3 March. */
export function isCalendarDate(value: string): boolean {
  const at = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  return !!at && !Number.isNaN(at.getTime()) && at.toISOString().startsWith(value);
}

/**
 * The [start, end) instants covering one lab-calendar day, for queries that must
 * agree with what the attendance picker shows. Takes the same "YYYY-MM-DD" the
 * forms submit.
 */
export function labDayRangeUtc(dateString: string): { start: Date; end: Date } {
  const [year, month, day] = dateString.split("-").map(Number);
  const rollover = new Date(Date.UTC(year, month - 1, day + 1));
  return {
    start: labDayStartUtc(year, month, day),
    end: labDayStartUtc(
      rollover.getUTCFullYear(),
      rollover.getUTCMonth() + 1,
      rollover.getUTCDate()
    ),
  };
}

/**
 * Remaining time until the next lab midnight — the daily-puzzle reset. Measured
 * against the real instant that midnight falls at, so it stays correct on the
 * night the clocks jump.
 */
export function getTimeUntilLabMidnight(baseDate: Date = new Date()): {
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
} {
  const today = labClockParts(baseDate);
  const rollover = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));
  const nextMidnight = labDayStartUtc(
    rollover.getUTCFullYear(),
    rollover.getUTCMonth() + 1,
    rollover.getUTCDate()
  );

  const diffMs = Math.max(0, nextMidnight.getTime() - baseDate.getTime());
  const hours = Math.floor(diffMs / HOUR_MS);
  const minutes = Math.floor((diffMs % HOUR_MS) / MINUTE_MS);
  const seconds = Math.floor((diffMs % MINUTE_MS) / 1000);

  const pad = (n: number) => n.toString().padStart(2, "0");
  return {
    hours,
    minutes,
    seconds,
    formatted: `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`,
  };
}

/** "2 days", "5 h 12 min", "8 min": close enough for a wait that is read in passing. */
export function waitLabel(ms: number): string {
  const minutes = Math.ceil(ms / MINUTE_MS);
  const days = Math.floor(minutes / 1440);
  if (days > 0) return `${days} ${days === 1 ? "day" : "days"}`;
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

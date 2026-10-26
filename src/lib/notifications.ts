// src/lib/notifications.ts
// The whole model behind the top-bar bell: "what has landed this week, and which
// of those rows have I not read yet?"
//
// Nothing new is stored for it. A sheet, a material and a daily puzzle are each
// dated the moment they are created, so the feed is a date-window query, and a row
// counts as read exactly when the member says so. His marks live in this browser's
// localStorage — one read state shared across an account's devices would need a
// table, and the community runs none for this.

export type NotificationKind = "sheet" | "puzzle" | "material";

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  title: string;
  /** What cohort the row belongs to, so a trainee knows before opening it. */
  detail: string;
  href: string;
  createdAt: string;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** The bell reports the last week of content, never the whole archive. */
export const FEED_WINDOW_DAYS = 7;
/** The panel scrolls, so both the query and the reply stay bounded. */
export const MAX_NOTIFICATIONS = 12;
/** Kept "read" rows are remembered per device, but only the most recent ones, so
 *  the stored list cannot grow with every sheet the community ever publishes. */
export const MAX_READ_KEYS = 300;

// Where each kind opens. Sheets and materials are tabs of the trainee's own
// dashboard; the puzzle is a tab of the feed — all three routes every signed-in
// role may reach (see src/middleware.ts).
const HREFS: Record<NotificationKind, string> = {
  sheet: "/trainee",
  material: "/trainee?section=learning",
  puzzle: "/?tab=daily_puzzle",
};

export function notificationHref(kind: NotificationKind): string {
  return HREFS[kind];
}

/** Identity across kinds: a sheet id and a puzzle id never collide here. */
export function notificationKey(item: { kind: NotificationKind; id: string }): string {
  return `${item.kind}:${item.id}`;
}

/**
 * The rows this device has been told to drop. A marked row leaves the panel *and*
 * the badge — the date window alone cannot do that, because a sheet published
 * while the bell was open is newer than everything the member has already read.
 */
export function hideRead(
  items: NotificationItem[],
  readKeys: Iterable<string>
): NotificationItem[] {
  const read = new Set(readKeys);
  return items.filter((item) => !read.has(notificationKey(item)));
}

/** Most recent mark last, oldest dropped past the cap. */
export function withReadKey(
  keys: string[],
  key: string,
  limit: number = MAX_READ_KEYS
): string[] {
  return [...keys.filter((existing) => existing !== key), key].slice(-limit);
}

/**
 * The oldest row the feed may return. Read state lives in the browser, so the
 * server's only bound is this date: one week of content, never a walk through the
 * whole archive however old an account is.
 */
export function feedWindowStart(now: number = Date.now()): Date {
  return new Date(now - FEED_WINDOW_DAYS * DAY_MS);
}

/** Newest first, then capped — the three kinds compete for the same panel. */
export function mergeNotifications(
  groups: NotificationItem[][],
  limit: number = MAX_NOTIFICATIONS
): NotificationItem[] {
  return groups
    .flat()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
}

/** How long ago a row appeared, in the short form Codeforces uses. */
export function notificationAge(createdAt: string, now: number = Date.now()): string {
  const since = Math.max(0, now - Date.parse(createdAt));
  if (since < MINUTE_MS) return "just now";
  if (since < HOUR_MS) return `${Math.floor(since / MINUTE_MS)} min ago`;
  if (since < DAY_MS) return `${Math.floor(since / HOUR_MS)} h ago`;
  const days = Math.floor(since / DAY_MS);
  return days < 30 ? `${days} d ago` : `${Math.floor(days / 30)} mo ago`;
}

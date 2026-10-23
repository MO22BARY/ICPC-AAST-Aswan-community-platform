// src/lib/community-title.ts
// One place that decides what a person's community label says and what colour
// their name carries. The profile card and the standings both call it, so the
// two surfaces cannot disagree about the same account.

import { getRankTier } from "@/lib/codeforces-data";
import { FOUNDER_TEXT_CLASS, FOUNDER_TITLE, isFounder } from "@/lib/founder";

/**
 * The palette a staff member may paint his position with. Only the key is ever
 * stored, so a client can never inject a colour (or anything else) into the DOM.
 */
export const TITLE_COLORS = {
  gold: { text: "text-amber-600 dark:text-amber-400", swatch: "bg-amber-500" },
  cyan: { text: "text-sky-600 dark:text-sky-400", swatch: "bg-sky-500" },
  teal: { text: "text-teal-600 dark:text-teal-400", swatch: "bg-teal-500" },
  green: { text: "text-green-600 dark:text-green-500", swatch: "bg-green-600" },
  blue: { text: "text-blue-600 dark:text-blue-400", swatch: "bg-blue-600" },
  purple: { text: "text-purple-600 dark:text-purple-400", swatch: "bg-purple-600" },
  red: { text: "text-red-600 dark:text-red-500", swatch: "bg-red-600" },
  plain: { text: "text-gray-900 dark:text-white", swatch: "bg-gray-300" },
} as const;

export type TitleColorKey = keyof typeof TITLE_COLORS;

export const TITLE_COLOR_KEYS = Object.keys(TITLE_COLORS) as TitleColorKey[];

export function isTitleColorKey(value: unknown): value is TitleColorKey {
  return typeof value === "string" && (TITLE_COLOR_KEYS as string[]).includes(value);
}

/** The stored key, or null when unset or unknown — callers then fall back to the tier colour. */
export function titleColorClass(key?: string | null): string | null {
  return isTitleColorKey(key) ? TITLE_COLORS[key].text : null;
}

/** The picker dot for a key; an unknown key paints nothing rather than a default. */
export function titleSwatchClass(key: string): string {
  return isTitleColorKey(key) ? TITLE_COLORS[key].swatch : "";
}

/**
 * The place an account holds in the community, shown beside its username. The
 * owner types it for any account; the founder's is the fixed "Headquarters".
 * An empty result means the name stands alone, with no separator.
 */
export function communityTitleFor(username: string, stored?: string | null): string {
  if (isFounder(username)) return FOUNDER_TITLE;
  return stored?.trim() ?? "";
}

/** A trainee's position is his squad, so the label is derived and never typed. */
export function traineeTitleLabel(groupName: string, levelLabel: string | null): string {
  return `Trainee: ${groupName}${levelLabel ? ` · ${levelLabel}` : ""}`;
}

/**
 * The colour a NAME carries, on every surface that shows one: the founder's
 * neutral one, otherwise the colour the founder painted his community role with,
 * otherwise the Codeforces tier of his rating. Unrated stays the muted tier
 * colour, exactly as the profile has always shown it.
 *
 * `titleColor` is optional because not every list ships it — a caller that omits
 * it gets the tier colour, never a wrong one.
 */
export function displayNameClass(
  username: string,
  cfRating: number | null | undefined,
  titleColor?: string | null
): string {
  if (isFounder(username)) return FOUNDER_TEXT_CLASS;
  return titleColorClass(titleColor) ?? getRankTier(cfRating).textClass;
}

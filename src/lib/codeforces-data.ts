// src/lib/codeforces-data.ts
// Codeforces' own rank colours and profile addresses. Ratings themselves always
// come from the database.

export function cfProfileUrl(handle: string): string {
  return `https://codeforces.com/profile/${encodeURIComponent(handle)}`;
}

const UNRATED_CLASS = "text-zinc-500 dark:text-zinc-300";

/** The first rating above each rank, lowest rank first. */
const RANK_CLASSES: [below: number, textClass: string][] = [
  [1200, "text-gray-500 dark:text-zinc-300"], // Newbie
  [1400, "text-green-700 dark:text-green-500"], // Pupil
  [1600, "text-teal-700 dark:text-teal-400"], // Specialist
  [1900, "text-blue-600 dark:text-blue-400"], // Expert
  [2100, "text-purple-600 dark:text-purple-400"], // Candidate Master
  [2400, "text-amber-700 dark:text-amber-500"], // Master and International Master
  [Infinity, "text-red-600 dark:text-red-500"], // every Grandmaster
];

/** The colour Codeforces gives a name with this rating; an unrated one is muted. */
export function rankTextClass(rating: number | null | undefined): string {
  if (!rating) return UNRATED_CLASS;
  return RANK_CLASSES.find(([below]) => rating < below)![1];
}

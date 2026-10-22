// src/lib/founder.ts
// Codeforces shows its builder a pseudo-rank ("Headquarters") in place of the
// rating tier and paints the handle in the plain high-contrast colour instead
// of the rating colour. The username is hard-coded, never a database flag, so
// no admin action or profile edit can hand the treatment to anyone else.

export const FOUNDER_USERNAME = "3bdelbary";
export const FOUNDER_TITLE = "Headquarters";
export const FOUNDER_TEXT_CLASS = "text-gray-900 dark:text-white";

export function isFounder(username: string): boolean {
  return username === FOUNDER_USERNAME;
}

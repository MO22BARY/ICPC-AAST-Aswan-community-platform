// src/lib/founder.ts
// Codeforces shows its builder a neutral handle colour instead of a rating tier,
// and the founder's place in the community is the fixed word "Headquarters".
// Both are keyed on the username, never on a database flag or a role, so no admin
// action, community-role edit or profile change can hand the treatment to another
// account. The username itself is set in src/config/community.ts.
import { COMMUNITY } from "@/config/community";

export const FOUNDER_USERNAME = COMMUNITY.founderUsername;
export const FOUNDER_TITLE = "Headquarters";
export const FOUNDER_TEXT_CLASS = "text-gray-900 dark:text-white";

export function isFounder(username: string): boolean {
  return username === FOUNDER_USERNAME;
}

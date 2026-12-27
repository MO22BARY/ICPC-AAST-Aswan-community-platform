// src/lib/sheet-link.ts
// The Sheet model has no sheetUrl column: the admin pastes the Codeforces link
// and it is stored inside `description` as "Codeforces Sheet: <url>".
// Shared by the trainee API (to expose the link) and both admin/trainee UIs.
export function codeforcesUrlFromDescription(description?: string | null): string | null {
  if (!description) return null;
  const match = description.match(/https?:\/\/(www\.)?codeforces\.com\/[^\s\]\)\>]+/i);
  return match ? match[0] : null;
}

export interface ContestLink {
  contestId: number;
  /** The contest's own page; its problems are at `${page}/problem/<index>`. */
  page: string;
  /** A group contest is seen by its members only, so its solves are read from the contest itself. */
  inGroup: boolean;
}

const CONTEST_LINK =
  /^https?:\/\/(?:www\.)?codeforces\.com\/((?:(group)\/[\w-]+\/contest|contest|gym)\/(\d+))(?!\w)/i;

/** The contest a sheet's link points at: a public one, a gym or a group's. */
export function parseContestLink(url: string): ContestLink | null {
  const match = url.trim().match(CONTEST_LINK);
  if (!match) return null;
  return {
    contestId: Number(match[3]),
    page: `https://codeforces.com/${match[1]}`,
    inGroup: Boolean(match[2]),
  };
}

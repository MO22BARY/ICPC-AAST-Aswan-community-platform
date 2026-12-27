// src/lib/sheet-link.ts
// The Sheet model has no sheetUrl column: the admin pastes the Codeforces link
// and it is stored inside `description` as "Codeforces Sheet: <url>".
// Shared by the trainee API (to expose the link) and both admin/trainee UIs.
export function codeforcesUrlFromDescription(description?: string | null): string | null {
  if (!description) return null;
  const link = /https?:\/\/(?:www\.)?codeforces\.com\/[^\s\])>]+/i;
  // The sheet's own line first: the note before it may mention another page.
  return (description.match(SHEET_LINE)?.[0].match(link) ?? description.match(link))?.[0] ?? null;
}

const SHEET_LINE = /Codeforces Sheet:\s*https?:\/\/\S+/i;

/** The description without the line that holds the link: what a person wrote. */
export function noteFromDescription(description?: string | null): string {
  return (description ?? "").replace(new RegExp(SHEET_LINE, "gi"), "").trim();
}

/** What is stored as the description: the note, then the link on a line of its own. */
export function describeSheet(note: string, link: string): string {
  return [note.trim(), link.trim() && `Codeforces Sheet: ${link.trim()}`].filter(Boolean).join("\n\n");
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

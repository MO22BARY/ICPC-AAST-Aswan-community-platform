// src/lib/codeforces.ts
// Thin, isolated client around the public Codeforces API.
// Kept dependency-free (native fetch) so it works identically in
// Route Handlers, Server Components, and the Vercel Cron function.

const CF_BASE = process.env.CODEFORCES_API_BASE ?? "https://codeforces.com/api";

export interface CFProblem {
  contestId?: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
}

export interface CFSubmission {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  problem: CFProblem;
  verdict?: string;
}

export interface CFUserInfo {
  handle: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
  firstName?: string;
  lastName?: string;
  avatar?: string;
  titlePhoto?: string;
}

export class CodeforcesApiError extends Error {
  constructor(message: string, public readonly handle?: string) {
    super(message);
    this.name = "CodeforcesApiError";
  }
}

/** Fetch up to `count` most recent submissions for a single handle. */
export async function fetchUserStatus(handle: string, count = 1000): Promise<CFSubmission[]> {
  const res = await fetch(`${CF_BASE}/user.status?handle=${encodeURIComponent(handle)}&from=1&count=${count}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new CodeforcesApiError(`HTTP ${res.status} on user.status`, handle);
  const json = await res.json();
  if (json.status !== "OK") throw new CodeforcesApiError(json.comment ?? "Unknown CF error", handle);
  return json.result as CFSubmission[];
}

/** Batch-fetch rating info for multiple handles in a single request (CF supports ';'-separated handles). */
export async function fetchUserInfo(handles: string[]): Promise<CFUserInfo[]> {
  if (handles.length === 0) return [];
  const res = await fetch(`${CF_BASE}/user.info?handles=${handles.map(encodeURIComponent).join(";")}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new CodeforcesApiError(`HTTP ${res.status} on user.info`);
  const json = await res.json();
  if (json.status !== "OK") throw new CodeforcesApiError(json.comment ?? "Unknown CF error");
  return json.result as CFUserInfo[];
}

/** Verify a handle actually exists before letting a trainee link it (used by /api/handles). */
export async function verifyHandleExists(handle: string): Promise<boolean> {
  try {
    const infos = await fetchUserInfo([handle]);
    return infos.length > 0;
  } catch {
    return false;
  }
}

/** Build the canonical CF problemset URL for a given problem. */
export function buildProblemUrl(contestId: number | undefined, index: string): string {
  return `https://codeforces.com/problemset/problem/${contestId}/${index}`;
}

/** Deterministic composite id used to dedupe submissions in our DB (matches Prisma's problemId field). */
export function buildProblemId(contestId: number | undefined, index: string): string {
  return `${contestId ?? "NA"}${index.trim().toUpperCase()}`;
}

/**
 * Parse a Codeforces problem URL (either the "/problemset/problem/{contestId}/{index}"
 * or "/contest/{contestId}/problem/{index}" form) back into { contestId, index } so a
 * Task authored with a plain URL can be matched against a synced Submission's problemId
 * (see buildProblemId). Returns null if the URL doesn't look like a CF problem link.
 */
export function parseCfProblemUrl(url: string): { contestId: number; index: string } | null {
  const problemsetMatch = url.match(/codeforces\.com\/problemset\/problem\/(\d+)\/([A-Za-z0-9]+)/i);
  if (problemsetMatch) {
    return { contestId: Number(problemsetMatch[1]), index: problemsetMatch[2].toUpperCase() };
  }
  const contestMatch = url.match(/codeforces\.com\/contest\/(\d+)\/problem\/([A-Za-z0-9]+)/i);
  if (contestMatch) {
    return { contestId: Number(contestMatch[1]), index: contestMatch[2].toUpperCase() };
  }
  const gymMatch = url.match(/codeforces\.com\/gym\/(\d+)\/problem\/([A-Za-z0-9]+)/i);
  if (gymMatch) {
    return { contestId: Number(gymMatch[1]), index: gymMatch[2].toUpperCase() };
  }
  return null;
}

/** Build the same dedupe id (see buildProblemId) directly from a CF problem URL, or null if unparseable. */
export function buildProblemIdFromUrl(url: string): string | null {
  const parsed = parseCfProblemUrl(url);
  return parsed ? buildProblemId(parsed.contestId, parsed.index) : null;
}

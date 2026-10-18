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

const CF_TIMEOUT_MS = 10_000;
const CF_RETRY_DELAY_MS = 800;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * GET a CF endpoint with a hard 10s timeout and one bounded retry when the
 * API is rate-limiting (429), erroring (5xx), or the request times out.
 * Non-retryable HTTP failures and `status !== "OK"` payloads throw immediately.
 */
async function cfFetchResult(url: string, handle?: string): Promise<unknown> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(CF_TIMEOUT_MS),
      });
      if (!res.ok) {
        const error = new CodeforcesApiError(`HTTP ${res.status} from Codeforces`, handle);
        if (res.status === 429 || res.status >= 500) {
          lastError = error;
          if (attempt === 0) await sleep(CF_RETRY_DELAY_MS * (attempt + 1));
          continue;
        }
        throw error;
      }
      const json = await res.json();
      if (json.status !== "OK") {
        throw new CodeforcesApiError(json.comment ?? "Unknown CF error", handle);
      }
      return json.result;
    } catch (err) {
      if (err instanceof CodeforcesApiError) throw err;
      // Timeout / network failure: retry once, then surface.
      lastError = err;
      if (attempt === 0) await sleep(CF_RETRY_DELAY_MS * (attempt + 1));
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new CodeforcesApiError("Codeforces request failed", handle);
}

/**
 * Fetch a handle's submissions, paging through `user.status` in 1000-row
 * pages up to `maxCount` (5 pages by default). A single count=1000 call
 * silently truncates prolific accounts.
 */
export async function fetchUserStatus(handle: string, maxCount = 5000): Promise<CFSubmission[]> {
  const PAGE_SIZE = 1000;
  const all: CFSubmission[] = [];
  for (let from = 1; from <= maxCount; from += PAGE_SIZE) {
    const page = (await cfFetchResult(
      `${CF_BASE}/user.status?handle=${encodeURIComponent(handle)}&from=${from}&count=${PAGE_SIZE}`,
      handle
    )) as CFSubmission[];
    all.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return all;
}

/** Batch-fetch rating info for multiple handles in a single request (CF supports ';'-separated handles). */
export async function fetchUserInfo(handles: string[]): Promise<CFUserInfo[]> {
  if (handles.length === 0) return [];
  return (await cfFetchResult(
    `${CF_BASE}/user.info?handles=${handles.map(encodeURIComponent).join(";")}`
  )) as CFUserInfo[];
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

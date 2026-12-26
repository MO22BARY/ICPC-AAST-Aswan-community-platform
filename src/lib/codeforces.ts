// src/lib/codeforces.ts
// Thin, isolated client around the Codeforces API.
// Kept dependency-free (native fetch + node:crypto) so it works identically in
// Route Handlers, Server Components, and the Vercel Cron function.
//
// Two kinds of calls:
//   - anonymous  -> public data only (user.status, user.info)
//   - signed     -> adds apiKey/time/apiSig and unlocks data that is private to
//     a group, i.e. submissions and problems of PRIVATE group contests. This is
//     the only supported route to that data; no HTML scraping and no session
//     cookies are used anywhere.
import crypto from "node:crypto";

const CF_BASE = process.env.CODEFORCES_API_BASE ?? "https://codeforces.com/api";

export interface CFProblem {
  contestId?: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
}

/** A submission is credited to a party: one handle, or every member of a team. */
export interface CFParty {
  handle?: string;
  members?: { handle?: string }[];
}

export interface CFSubmission {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  problem: CFProblem;
  verdict?: string;
  author?: CFParty;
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

/** Codeforces allows one request every two seconds (codeforces.com/apiHelp). */
export const CF_REQUEST_SPACING_MS = 2000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * GET a CF endpoint with a hard 10s timeout and one bounded retry when the
 * API is rate-limiting (429 or "Call limit exceeded"), erroring (5xx), or the request times out.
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
        // A refusal such as "handles: User with handle x not found" is a 400 whose body says why.
        const reason = await res.json().then((body) => body?.comment, () => null);
        const error = new CodeforcesApiError(
          typeof reason === "string" ? reason : `Codeforces is not answering right now (HTTP ${res.status}). Try again in a minute.`,
          handle
        );
        const tooSoon = /limit exceeded/i.test(error.message);
        if (tooSoon || res.status === 429 || res.status >= 500) {
          lastError = error;
          if (attempt === 0) await sleep(tooSoon ? CF_REQUEST_SPACING_MS : CF_RETRY_DELAY_MS);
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
    await sleep(CF_REQUEST_SPACING_MS); // next page is a second request: respect the call limit
  }
  return all;
}

/** Fetch only the most recent `count` submissions for a handle (single CF API request). */
export async function fetchRecentUserStatus(handle: string, count = 20): Promise<CFSubmission[]> {
  return (await cfFetchResult(
    `${CF_BASE}/user.status?handle=${encodeURIComponent(handle)}&from=1&count=${count}`,
    handle
  )) as CFSubmission[];
}

const RECENT = 100;

/** Everything a handle sent since `since`, however long ago that was. */
export async function submissionsSince(handle: string | null, since: Date): Promise<CFSubmission[]> {
  if (!handle) return [];
  const recent = await fetchRecentUserStatus(handle, RECENT);
  const oldest = recent[recent.length - 1];
  const reachesBack = recent.length < RECENT || oldest.creationTimeSeconds * 1000 < since.getTime();
  return reachesBack ? recent : fetchUserStatus(handle);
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

/**
 * Problem id for every Codeforces problem URL shape, private-group contests
 * (`/group/<hash>/contest/<id>/problem/<index>`) included.
 *
 * `buildProblemIdFromUrl` deliberately skips group links: no synced submission
 * can carry that id, so treating a group task as auto-tracked would leave it
 * permanently unticked. Anything that also counts coach ticks needs the wider
 * match, so it gets this function instead.
 */
export function buildProblemIdFromAnyUrl(url: string): string | null {
  const known = buildProblemIdFromUrl(url);
  if (known) return known;
  const group = url.match(
    /codeforces\.com\/group\/[^/]+\/contest\/(\d+)\/problem\/([A-Za-z0-9]+)\/?$/i
  );
  return group ? buildProblemId(Number(group[1]), group[2]) : null;
}

/** True when a Codeforces API key pair is configured — required to read private group contests. */
export function hasCfApiAccess(): boolean {
  return Boolean(process.env.CODEFORCES_API_KEY && process.env.CODEFORCES_API_SECRET);
}

/**
 * Build a signed Codeforces API URL (the official apiKey/apiSecret scheme).
 *
 * apiSig = <rand> + hex(SHA-512("<rand>/<methodName>?<all params>#<secret>")),
 * where the params are apiKey, time (unix seconds) and the method-specific ones,
 * sorted lexicographically by name and joined with `&` exactly as they are sent —
 * so values stay unencoded here (ids and handles are alphanumeric by construction).
 * Codeforces rejects a `time` more than 5 minutes away from its clock.
 */
export function buildSignedCfUrl(
  methodName: string,
  params: Record<string, string | number> = {}
): string {
  const apiKey = process.env.CODEFORCES_API_KEY;
  const apiSecret = process.env.CODEFORCES_API_SECRET;
  if (!apiKey || !apiSecret) {
    throw new CodeforcesApiError(
      "CODEFORCES_API_KEY / CODEFORCES_API_SECRET are not set, so signed Codeforces requests are unavailable."
    );
  }

  const rand = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  const query = Object.entries({ apiKey, time: Math.floor(Date.now() / 1000), ...params })
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const digest = crypto
    .createHash("sha512")
    .update(`${rand}/${methodName}?${query}#${apiSecret}`)
    .digest("hex");

  return `${CF_BASE}/${methodName}?${query}&apiSig=${rand}${digest}`;
}

/** Handles credited with a submission: an individual party, or every member of a team. */
export function submissionHandles(submission: CFSubmission): string[] {
  return [submission.author?.handle, ...(submission.author?.members ?? []).map((m) => m.handle)].filter(
    (handle): handle is string => Boolean(handle)
  );
}

/**
 * Page through a contest's submissions with a signed `contest.status`.
 * This is what makes a PRIVATE group contest readable server-side; team
 * submissions arrive credited to the party, so use submissionHandles().
 *
 * `contest.status` is newest-first, so stopping early drops the OLDEST
 * submissions of the round — i.e. the solves made while the contest was still
 * running, which is exactly what a sheet tick needs to see. Paging therefore
 * runs to the short page that means "no more", and the page cap only exists so
 * one enormous round cannot swallow the whole cron budget. When the cap bites it
 * is reported, never hidden.
 */
export const MAX_CONTEST_STATUS_PAGES = 20; // 10,000 submissions ≈ 200 trainees × 50 attempts

export interface ContestStatus {
  submissions: CFSubmission[];
  /** How far paging got, when the cap stopped it rather than the API. */
  truncatedAfter: number | null;
}

export async function fetchContestStatus(
  contestId: number,
  maxPages = MAX_CONTEST_STATUS_PAGES
): Promise<ContestStatus> {
  const PAGE_SIZE = 500;
  const submissions: CFSubmission[] = [];
  for (let page = 0; page < maxPages; page++) {
    const rows = (await cfFetchResult(
      buildSignedCfUrl("contest.status", {
        contestId,
        from: page * PAGE_SIZE + 1,
        count: PAGE_SIZE,
      })
    )) as CFSubmission[];
    submissions.push(...rows);
    // Only space out a request that is actually going to happen: a short page or
    // the cap ends the pass, and 1.5s of dead sleep is one handle's worth of sweep.
    if (rows.length < PAGE_SIZE || page + 1 === maxPages) break;
    await sleep(CF_REQUEST_SPACING_MS);
  }
  return {
    submissions,
    truncatedAfter: submissions.length === maxPages * PAGE_SIZE ? submissions.length : null,
  };
}

/** Authoritative problem list of a (possibly private) contest, via signed `contest.standings`. */
export async function fetchContestProblems(contestId: number): Promise<CFProblem[]> {
  const result = (await cfFetchResult(
    buildSignedCfUrl("contest.standings", { contestId, from: 1, count: 1 })
  )) as { problems?: CFProblem[] };
  return result.problems ?? [];
}

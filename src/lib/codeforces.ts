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

const CF_TIMEOUT_MS = 12_000;
const CF_RETRY_DELAY_MS = 800;
/** A request that broke is asked once more; one that came too soon only has to wait for its turn. */
const CF_TRIES = 2;
const CF_TURNS = 4;

/** Codeforces allows one request every two seconds (codeforces.com/apiHelp). */
export const CF_REQUEST_SPACING_MS = 2000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Requests refused together must not come back together. */
const nextTurn = () => sleep(CF_REQUEST_SPACING_MS * (1 + Math.random()));

/**
 * GET a CF endpoint with a hard timeout. It waits for its turn when the API is
 * rate-limiting (429 or "Call limit exceeded") and asks once more after a 5xx or a timeout.
 * Every other refusal throws immediately.
 */
async function cfFetchResult(url: string, handle?: string): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(CF_TIMEOUT_MS) });
    } catch (err) {
      if (attempt >= CF_TRIES) throw err;
      await sleep(CF_RETRY_DELAY_MS);
      continue;
    }
    // A refusal such as "handles: User with handle x not found" is a 400 whose body says why.
    const body = await res.json().catch(() => null);
    if (res.ok && body?.status === "OK") return body.result;

    const error = new CodeforcesApiError(
      typeof body?.comment === "string"
        ? body.comment
        : `Codeforces is not answering right now (HTTP ${res.status}). Try again in a minute.`,
      handle
    );
    const tooSoon = res.status === 429 || /limit exceeded/i.test(error.message);
    if (attempt >= (tooSoon ? CF_TURNS : res.status >= 500 ? CF_TRIES : 1)) throw error;
    await (tooSoon ? nextTurn() : sleep(CF_RETRY_DELAY_MS));
  }
}

/** The name in "User with handle x not found", or null for any other failure. */
function unknownHandle(err: unknown): string | null {
  return err instanceof CodeforcesApiError
    ? err.message.match(/User with handle (\S+) not found/i)?.[1] ?? null
    : null;
}

/**
 * One page of a handle's submissions. After a rename user.status no longer knows the old
 * name while user.info still does, so a member who renamed is found under the new one.
 */
async function userStatus(handle: string, from: number, count: number): Promise<CFSubmission[]> {
  const read = (name: string) =>
    cfFetchResult(
      `${CF_BASE}/user.status?handle=${encodeURIComponent(name)}&from=${from}&count=${count}`,
      handle
    ) as Promise<CFSubmission[]>;
  try {
    return await read(handle);
  } catch (err) {
    if (!unknownHandle(err)) throw err;
    const [info] = await fetchUserInfo([handle]);
    if (!info || info.handle.toLowerCase() === handle.toLowerCase()) throw err;
    return read(info.handle);
  }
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
    const page = await userStatus(handle, from, PAGE_SIZE);
    all.push(...page);
    if (page.length < PAGE_SIZE) break;
    await sleep(CF_REQUEST_SPACING_MS); // next page is a second request: respect the call limit
  }
  return all;
}

/** Fetch only the most recent `count` submissions for a handle (single CF API request). */
export async function fetchRecentUserStatus(handle: string, count = 20): Promise<CFSubmission[]> {
  return userStatus(handle, 1, count);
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

/**
 * Profiles by the name we asked for, which after a rename is not the profile's own. Codeforces
 * refuses a whole list over one name it does not know, so that name is dropped and the rest
 * asked again; the caller sees it as missing.
 */
export async function fetchProfiles(handles: string[]): Promise<Map<string, CFUserInfo>> {
  const found = new Map<string, CFUserInfo>();
  let asking = handles;
  let infos: CFUserInfo[] | null = null;
  while (asking.length > 0 && !infos) {
    try {
      infos = await fetchUserInfo(asking);
    } catch (err) {
      const unknown = unknownHandle(err)?.toLowerCase();
      const rest = asking.filter((h) => h.toLowerCase() !== unknown);
      if (rest.length === asking.length) throw err;
      asking = rest;
      await sleep(CF_REQUEST_SPACING_MS);
    }
  }
  const byName = new Map(infos?.map((info) => [info.handle.toLowerCase(), info]));
  for (const handle of asking) {
    let info = byName.get(handle.toLowerCase());
    if (!info) {
      await sleep(CF_REQUEST_SPACING_MS);
      [info] = await fetchUserInfo([handle]);
    }
    if (info) found.set(handle, info);
  }
  return found;
}

/** Every problem in the public archive. */
export async function fetchProblemset(): Promise<CFProblem[]> {
  const result = (await cfFetchResult(`${CF_BASE}/problemset.problems`)) as { problems: CFProblem[] };
  return result.problems;
}

/** When every contest started, by contest id. */
export async function fetchContestStarts(): Promise<Map<number, number>> {
  const contests = (await cfFetchResult(`${CF_BASE}/contest.list`)) as { id: number; startTimeSeconds?: number }[];
  return new Map(contests.map((c) => [c.id, (c.startTimeSeconds ?? 0) * 1000]));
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

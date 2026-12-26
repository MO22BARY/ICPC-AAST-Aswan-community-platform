// src/lib/duels.ts
// Problem picker and Codeforces reads for duels. How a duel is judged is in duel-rules.ts.
import { MAX_PROBLEMS, type DuelRulesKey } from "@/lib/duel-rules";

export interface DuelBracket {
  id: string;
  label: string;
  ratingMin: number;
  ratingMax: number;
}

export const DUEL_BRACKETS: DuelBracket[] = [
  { id: "l1", label: "800–1000 · Level 1", ratingMin: 800, ratingMax: 1000 },
  { id: "l2", label: "1100–1300 · Level 2", ratingMin: 1100, ratingMax: 1300 },
  { id: "mid", label: "1400–1600 · Specialist", ratingMin: 1400, ratingMax: 1600 },
  { id: "high", label: "1700–2000 · Expert", ratingMin: 1700, ratingMax: 2000 },
];

/** Valid Codeforces problem ratings in 100-pt steps (800..3500). */
export const DUEL_RATINGS: number[] = Array.from({ length: 28 }, (_, i) => 800 + i * 100);

export const DUEL_DURATION_PRESETS = [15, 30, 45, 60, 90, 120] as const;

export const DUEL_PROBLEM_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export const DUEL_TOPIC_TAGS = [
  "implementation",
  "math",
  "greedy",
  "dp",
  "graphs",
  "binary search",
  "data structures",
  "strings",
  "sortings",
  "two pointers",
  "number theory",
  "trees",
] as const;

export type DuelEnding = "points" | "time" | "forfeit";

/**
 * How a finished duel came to its end. Older duels did not record it, but nothing except a
 * player leaving stops one early with problems still open and the match undecided, or
 * gives it to a player who is not ahead.
 */
export function duelEnding(d: {
  ending?: string | null;
  mode: DuelRulesKey;
  challengerId: string;
  winnerId: string | null;
  challengerScore: number;
  opponentScore: number;
  endsAt: Date | string | null;
  completedAt: Date | string | null;
  problems: { points: number; solvedById: string | null }[];
}): DuelEnding {
  if (d.ending) return d.ending as DuelEnding;
  const lead = d.challengerScore - d.opponentScore;
  if (d.winnerId && (d.winnerId === d.challengerId ? lead : -lead) <= 0) return "forfeit";

  const total = d.problems.reduce((sum, p) => sum + p.points, 0);
  const allSolved = d.problems.every((p) => p.solvedById);
  const clinched =
    d.mode === "LOCKOUT" && Math.max(d.challengerScore, d.opponentScore) > total / 2;
  if (allSolved || clinched) return "points";

  const inTime = d.endsAt && d.completedAt && new Date(d.completedAt) < new Date(d.endsAt);
  return inTime && d.winnerId ? "forfeit" : "time";
}

export interface CfProblemCandidate {
  contestId: number;
  index: string;
  name: string;
  rating?: number;
  tags?: string[];
}

export interface PickedDuelProblem {
  order: number;
  points: number;
  contestId: number;
  index: string;
  problemId: string;
  name: string;
  rating: number | null;
  problemUrl: string;
}

export interface CfDuelSubmission {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  verdict?: string;
  problem: {
    contestId?: number;
    index: string;
  };
}

export function cfProblemKey(contestId: number, index: string): string {
  return `${contestId}${index.toUpperCase()}`;
}

export function cfProblemUrl(contestId: number, index: string): string {
  return `https://codeforces.com/problemset/problem/${contestId}/${encodeURIComponent(index)}`;
}

export interface ProblemFilter {
  ratingMin: number;
  ratingMax: number;
  /** At least one of these. */
  tags?: string[];
  avoidTags?: string[];
  /** Only problems of these contests. */
  contests?: Set<number> | null;
}

/** The problems a random pick chooses from: rated, inside the filter, solved by nobody in `solved`. */
export function eligibleProblems(pool: CfProblemCandidate[], solved: Set<string>, filter: ProblemFilter) {
  const clean = (tags: string[] = []) => tags.map((t) => t.trim().toLowerCase()).filter(Boolean);
  const wanted = clean(filter.tags);
  const avoided = clean(filter.avoidTags);
  return pool.filter((p) => {
    if (!p.contestId || !p.index || typeof p.rating !== "number") return false;
    if (p.rating < filter.ratingMin || p.rating > filter.ratingMax) return false;
    const tags = clean(p.tags);
    if (tags.includes("*special") || avoided.some((t) => tags.includes(t))) return false;
    if (wanted.length > 0 && !wanted.some((t) => tags.includes(t))) return false;
    if (filter.contests && !filter.contests.has(p.contestId)) return false;
    return !solved.has(cfProblemKey(p.contestId, p.index));
  });
}

/** Easiest first, each worth 100 points more than the one before. */
export function inPlayingOrder(problems: CfProblemCandidate[]): PickedDuelProblem[] {
  return [...problems]
    .sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0))
    .map((p, idx) => ({
      order: idx,
      points: (idx + 1) * 100,
      contestId: p.contestId,
      index: p.index,
      problemId: cfProblemKey(p.contestId, p.index),
      name: p.name,
      rating: p.rating ?? null,
      problemUrl: cfProblemUrl(p.contestId, p.index),
    }));
}

/** Picks at random from the eligible problems, or nothing when there are too few of them. */
export function pickDuelProblems(
  pool: CfProblemCandidate[],
  solvedSet: Set<string>,
  opts: ProblemFilter & { problemCount: number; rng?: () => number }
): PickedDuelProblem[] {
  const rng = opts.rng ?? Math.random;
  const count = Math.max(1, Math.min(MAX_PROBLEMS, opts.problemCount));
  const eligible = eligibleProblems(pool, solvedSet, opts);

  if (eligible.length < count) {
    return [];
  }

  // Fisher-Yates partial shuffle for unbiased random picks
  const arr = [...eligible];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  // Prefer distinct contests so problems don't share story/themes
  const chosen: CfProblemCandidate[] = [];
  const usedContests = new Set<number>();
  for (const cand of arr) {
    if (chosen.length >= count) break;
    if (!usedContests.has(cand.contestId)) {
      chosen.push(cand);
      usedContests.add(cand.contestId);
    }
  }
  // Fallback if fewer than N distinct contests existed
  for (const cand of arr) {
    if (chosen.length >= count) break;
    if (!chosen.includes(cand)) chosen.push(cand);
  }

  return inPlayingOrder(chosen);
}

// =========================================================================
// Codeforces reads. The problemset is kept for half an hour, contest dates for longer.
// =========================================================================

const CF_BASE = process.env.CODEFORCES_API_BASE ?? "https://codeforces.com/api";

let cachedProblemset: { fetchedAt: number; problems: CfProblemCandidate[] } | null = null;
const PROBLEMSET_TTL_MS = 30 * 60 * 1000;

export async function fetchCfProblemset(): Promise<CfProblemCandidate[]> {
  if (cachedProblemset && Date.now() - cachedProblemset.fetchedAt < PROBLEMSET_TTL_MS) {
    return cachedProblemset.problems;
  }
  const res = await fetch(`${CF_BASE}/problemset.problems`, {
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    throw new Error(`Codeforces problemset API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    status: string;
    result?: { problems?: CfProblemCandidate[] };
    comment?: string;
  };
  if (data.status !== "OK" || !Array.isArray(data.result?.problems)) {
    throw new Error(data.comment || "Codeforces problemset API returned an unexpected payload.");
  }
  cachedProblemset = { fetchedAt: Date.now(), problems: data.result.problems };
  return data.result.problems;
}

let cachedContests: { fetchedAt: number; startedAt: Map<number, number> } | null = null;
const CONTESTS_TTL_MS = 6 * 60 * 60 * 1000;

/** The contests held since the start of a year. */
export async function fetchContestsSince(year: number): Promise<Set<number>> {
  if (!cachedContests || Date.now() - cachedContests.fetchedAt > CONTESTS_TTL_MS) {
    const res = await fetch(`${CF_BASE}/contest.list`, { cache: "no-store", signal: AbortSignal.timeout(12_000) });
    const data = (await res.json().catch(() => null)) as {
      status?: string;
      result?: { id: number; startTimeSeconds?: number }[];
    } | null;
    if (data?.status !== "OK" || !data.result) throw new Error("Codeforces contest.list did not answer.");
    cachedContests = {
      fetchedAt: Date.now(),
      startedAt: new Map(data.result.map((c) => [c.id, (c.startTimeSeconds ?? 0) * 1000])),
    };
  }
  const from = Date.UTC(year, 0, 1);
  return new Set([...cachedContests.startedAt].filter(([, at]) => at >= from).map(([id]) => id));
}

export async function fetchRecentUserSubmissions(
  handle: string,
  count = 50
): Promise<CfDuelSubmission[]> {
  const url = `${CF_BASE}/user.status?handle=${encodeURIComponent(
    handle
  )}&from=1&count=${count}`;
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`Codeforces user.status failed for @${handle} (HTTP ${res.status})`);
  }
  const data = (await res.json()) as {
    status: string;
    result?: CfDuelSubmission[];
    comment?: string;
  };
  if (data.status !== "OK" || !Array.isArray(data.result)) {
    throw new Error(data.comment || `Codeforces user.status failed for @${handle}`);
  }
  return data.result;
}

export async function fetchUserSolvedProblemIds(handle: string): Promise<Set<string>> {
  const subs = await fetchRecentUserSubmissions(handle, 1500);
  const solved = new Set<string>();
  for (const s of subs) {
    if (s.verdict !== "OK") continue;
    const cid = s.problem.contestId ?? s.contestId;
    if (cid) solved.add(cfProblemKey(cid, s.problem.index));
  }
  return solved;
}

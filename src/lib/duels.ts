// src/lib/duels.ts
// Problem picker for duels. How a duel is judged is in duel-rules.ts, what Codeforces is
// asked in duel-problems.ts.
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

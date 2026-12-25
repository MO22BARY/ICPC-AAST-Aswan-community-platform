// src/lib/duels.ts
// 1v1 Codeforces Duels — Pure Problem Picker, Verdict Evaluator, and CF API Helpers.
// Codeforces is the judge: every problem comes from problemset.problems and every
// solve is verified from user.status after duel.startedAt.

export type DuelModeKey = "SPRINT" | "LOCKOUT";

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

/** Valid Codeforces problem ratings in 100-pt steps (800..3000). */
export const DUEL_RATINGS: number[] = Array.from({ length: 23 }, (_, i) => 800 + i * 100);

export const DUEL_DURATION_PRESETS = [15, 30, 45, 60, 90, 120] as const;

export const DUEL_PROBLEM_COUNTS = [1, 2, 3, 4, 5, 6] as const;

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

export const DUEL_MODE_CONFIG: Record<
  DuelModeKey,
  { label: string; durationMinutes: number; problemCount: number; points: number[]; summary: string }
> = {
  SPRINT: {
    label: "Quick Sprint",
    durationMinutes: 30,
    problemCount: 1,
    points: [100],
    summary: "1 problem · 30 min · First AC wins",
  },
  LOCKOUT: {
    label: "Lockout 1v1",
    durationMinutes: 45,
    problemCount: 3,
    points: [100, 200, 300],
    summary: "3 problems (100/200/300 pts) · 45 min · First AC locks each problem",
  },
};

export type DuelEnding = "points" | "time" | "forfeit";

/**
 * How a finished duel came to its end. A player who leaves is not recorded as such, but
 * nothing else stops a duel early with problems still open and the match undecided, and
 * nothing else gives it to a player who is not ahead.
 */
export function duelEnding(d: {
  mode: DuelModeKey;
  challengerId: string;
  winnerId: string | null;
  challengerScore: number;
  opponentScore: number;
  endsAt: Date | string | null;
  completedAt: Date | string | null;
  problems: { points: number; solvedById: string | null }[];
}): DuelEnding {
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

/** The most problems one contest of ours ever asks for. */
const MAX_PICKED = 10;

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

/**
 * Pure problem picker: selects 1 (Sprint) or 3 (Lockout) problems in `[ratingMin, ratingMax]`
 * that neither player has ever solved on Codeforces.
 */
export function pickDuelProblems(
  pool: CfProblemCandidate[],
  solvedSet: Set<string>,
  opts: {
    mode: DuelModeKey;
    problemCount?: number;
    ratingMin: number;
    ratingMax: number;
    tags?: string[];
    rng?: () => number;
  }
): PickedDuelProblem[] {
  const rng = opts.rng ?? Math.random;
  const cfg = DUEL_MODE_CONFIG[opts.mode];
  const count = Math.max(1, Math.min(MAX_PICKED, opts.problemCount ?? cfg.problemCount));
  const wantedTags = (opts.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);

  const eligible = pool.filter((p) => {
    if (!p.contestId || !p.index || typeof p.rating !== "number") return false;
    if (p.rating < opts.ratingMin || p.rating > opts.ratingMax) return false;
    if (p.tags?.includes("*special")) return false;
    if (wantedTags.length > 0) {
      const pTags = (p.tags ?? []).map((t) => t.toLowerCase());
      if (!wantedTags.some((t) => pTags.includes(t))) return false;
    }
    if (solvedSet.has(cfProblemKey(p.contestId, p.index))) return false;
    return true;
  });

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

  // Sort ascending by rating so points scale cleanly (100, 200, 300, ..., 600)
  chosen.sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0));

  return chosen.map((p, idx) => ({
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

export interface DuelProblemState {
  id: string;
  problemId: string;
  points: number;
  solvedById: string | null;
  solvedAt: Date | null;
  challengerAttempts?: number;
  opponentAttempts?: number;
}

export interface DuelProblemAttemptSummary {
  problemRowId: string;
  challengerAttempts: number;
  opponentAttempts: number;
}

export interface DuelEvaluationResult {
  newlySolved: { problemRowId: string; solvedById: string; solvedAt: Date }[];
  problemAttempts: DuelProblemAttemptSummary[];
  challengerScore: number;
  opponentScore: number;
  completed: boolean;
  winnerId: string | null;
}

/**
 * Pure, deterministic duel verdict evaluator.
 * - Only `verdict === "OK"` submissions with `startedAt <= creationTime <= endsAt` count.
 * - First Accepted verdict locks the problem; already-locked problems never change owner.
 * - Completes early if Sprint is solved, all Lockout problems are solved, or one player
 *   clinches strictly more than half of the total Lockout points (e.g. >= 400 of 600).
 */
export function evaluateDuelVerdicts(input: {
  mode: DuelModeKey;
  challengerId: string;
  opponentId: string;
  startedAt: Date;
  endsAt: Date;
  problems: DuelProblemState[];
  challengerSubs: CfDuelSubmission[];
  opponentSubs: CfDuelSubmission[];
  now?: Date;
}): DuelEvaluationResult {
  const now = input.now ?? new Date();
  const startSec = Math.floor(input.startedAt.getTime() / 1000);
  const endSec = Math.floor(input.endsAt.getTime() / 1000);

  const earliestOk = (subs: CfDuelSubmission[], problemId: string): CfDuelSubmission | null => {
    let best: CfDuelSubmission | null = null;
    for (const s of subs) {
      if (s.verdict !== "OK") continue;
      const cid = s.problem.contestId ?? s.contestId;
      if (!cid) continue;
      if (cfProblemKey(cid, s.problem.index) !== problemId) continue;
      if (s.creationTimeSeconds < startSec || s.creationTimeSeconds > endSec) continue;
      if (
        !best ||
        s.creationTimeSeconds < best.creationTimeSeconds ||
        (s.creationTimeSeconds === best.creationTimeSeconds && s.id < best.id)
      ) {
        best = s;
      }
    }
    return best;
  };

  const countWrongAttempts = (
    subs: CfDuelSubmission[],
    problemId: string,
    cutoffSec: number
  ): number => {
    let wrong = 0;
    for (const s of subs) {
      if (!s.verdict || s.verdict === "OK" || s.verdict === "TESTING" || s.verdict === "COMPILATION_ERROR") {
        continue;
      }
      const cid = s.problem.contestId ?? s.contestId;
      if (!cid) continue;
      if (cfProblemKey(cid, s.problem.index) !== problemId) continue;
      if (s.creationTimeSeconds < startSec || s.creationTimeSeconds > cutoffSec) continue;
      wrong++;
    }
    return wrong;
  };

  const newlySolved: { problemRowId: string; solvedById: string; solvedAt: Date }[] = [];
  const problemAttempts: DuelProblemAttemptSummary[] = [];
  let challengerScore = 0;
  let opponentScore = 0;
  let totalPoints = 0;
  let solvedCount = 0;

  for (const prob of input.problems) {
    totalPoints += prob.points;
    let owner = prob.solvedById;
    let solvedAt = prob.solvedAt;

    if (!owner) {
      const cSub = earliestOk(input.challengerSubs, prob.problemId);
      const oSub = earliestOk(input.opponentSubs, prob.problemId);

      if (cSub && oSub) {
        const winnerSub =
          cSub.creationTimeSeconds < oSub.creationTimeSeconds ||
          (cSub.creationTimeSeconds === oSub.creationTimeSeconds && cSub.id <= oSub.id)
            ? { userId: input.challengerId, sub: cSub }
            : { userId: input.opponentId, sub: oSub };
        owner = winnerSub.userId;
        solvedAt = new Date(winnerSub.sub.creationTimeSeconds * 1000);
        newlySolved.push({
          problemRowId: prob.id,
          solvedById: owner,
          solvedAt,
        });
      } else if (cSub) {
        owner = input.challengerId;
        solvedAt = new Date(cSub.creationTimeSeconds * 1000);
        newlySolved.push({
          problemRowId: prob.id,
          solvedById: owner,
          solvedAt,
        });
      } else if (oSub) {
        owner = input.opponentId;
        solvedAt = new Date(oSub.creationTimeSeconds * 1000);
        newlySolved.push({
          problemRowId: prob.id,
          solvedById: owner,
          solvedAt,
        });
      }
    }

    const cutoffSec = solvedAt ? Math.min(endSec, Math.floor(solvedAt.getTime() / 1000)) : endSec;
    const cWrong = Math.max(
      prob.challengerAttempts ?? 0,
      countWrongAttempts(input.challengerSubs, prob.problemId, cutoffSec)
    );
    const oWrong = Math.max(
      prob.opponentAttempts ?? 0,
      countWrongAttempts(input.opponentSubs, prob.problemId, cutoffSec)
    );
    problemAttempts.push({
      problemRowId: prob.id,
      challengerAttempts: cWrong,
      opponentAttempts: oWrong,
    });

    if (owner) {
      solvedCount++;
      if (owner === input.challengerId) challengerScore += prob.points;
      else if (owner === input.opponentId) opponentScore += prob.points;
    }
  }

  const expired = now.getTime() >= input.endsAt.getTime();
  const allSolved = input.problems.length > 0 && solvedCount >= input.problems.length;
  const clinched =
    input.mode === "LOCKOUT" &&
    totalPoints > 0 &&
    (challengerScore > totalPoints / 2 || opponentScore > totalPoints / 2);

  const completed = expired || allSolved || clinched;
  let winnerId: string | null = null;
  if (completed) {
    if (challengerScore > opponentScore) winnerId = input.challengerId;
    else if (opponentScore > challengerScore) winnerId = input.opponentId;
  }

  return {
    newlySolved,
    problemAttempts,
    challengerScore,
    opponentScore,
    completed,
    winnerId,
  };
}

// =========================================================================
// Codeforces Live API Fetchers (with 30-min problemset cache)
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

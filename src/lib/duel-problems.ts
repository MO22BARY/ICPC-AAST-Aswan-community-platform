// src/lib/duel-problems.ts
// Which problems a duel is played on, and who has already solved them. Server only.
import { fetchContestStarts, fetchProblemset, fetchRecentUserStatus, submissionsSince } from "@/lib/codeforces";
import type { ProblemChoice } from "@/lib/duel-settings";
import { VERDICT_WAIT_MS } from "@/lib/duel-rules";
import {
  cfProblemKey,
  eligibleProblems,
  inPlayingOrder,
  pickDuelProblems,
  type CfProblemCandidate,
  type PickedDuelProblem,
} from "@/lib/duels";

/** A refusal the visitor should read, with its HTTP status. */
export class DuelError extends Error {
  constructor(
    message: string,
    readonly status = 409
  ) {
    super(message);
  }
}

/** Keeps an answer for a while. Everybody who asks meanwhile shares one request, and a failed one is forgotten. */
function kept<T>(ttlMs: number, read: () => Promise<T>): () => Promise<T> {
  let last: { at: number; answer: Promise<T> } | null = null;
  return () => {
    if (!last || Date.now() - last.at > ttlMs) {
      const mine = { at: Date.now(), answer: read() };
      last = mine;
      mine.answer.catch(() => {
        if (last === mine) last = null;
      });
    }
    return last.answer;
  };
}

export const fetchCfProblemset = kept(30 * 60_000, async () => (await fetchProblemset()) as CfProblemCandidate[]);
const contestStarts = kept(6 * 60 * 60_000, fetchContestStarts);

/** The contests held since the start of a year. */
async function contestsSince(year: number): Promise<Set<number>> {
  const from = Date.UTC(year, 0, 1);
  return new Set([...(await contestStarts())].filter(([, at]) => at >= from).map(([id]) => id));
}

/** Codeforces turns parallel callers away, so handles are read a few at a time. */
const READ_TOGETHER = 3;
/** How far back a handle's solves are read. */
const RECENT_TRIES = 1500;
const SOLVED_TTL_MS = 5 * 60_000;
const solvedCache = new Map<string, { at: number; ids: Set<string> }>();

async function solvedBy(handle: string, recentEnough: boolean): Promise<Set<string>> {
  const cached = solvedCache.get(handle);
  if (recentEnough && cached && Date.now() - cached.at < SOLVED_TTL_MS) return cached.ids;
  const ids = new Set<string>();
  for (const s of await fetchRecentUserStatus(handle, RECENT_TRIES)) {
    const contestId = s.problem.contestId ?? s.contestId;
    if (s.verdict === "OK" && contestId) ids.add(cfProblemKey(contestId, s.problem.index));
  }
  if (solvedCache.size > 200) solvedCache.clear();
  solvedCache.set(handle, { at: Date.now(), ids });
  return ids;
}

export interface ProblemSource {
  pool: CfProblemCandidate[];
  contests: Set<number> | null;
  /** What each handle has solved, in the order the handles were given. */
  solved: Set<string>[];
}

/** Asks Codeforces for everything a choice needs. `recentEnough` accepts an answer a few minutes old. */
export async function loadProblems(
  sinceYear: number | null,
  handles: string[],
  recentEnough = false
): Promise<ProblemSource> {
  try {
    const [pool, contests] = await Promise.all([
      fetchCfProblemset(),
      sinceYear ? contestsSince(sinceYear) : null,
    ]);
    const solved: Set<string>[] = [];
    for (let i = 0; i < handles.length; i += READ_TOGETHER) {
      solved.push(...(await Promise.all(handles.slice(i, i + READ_TOGETHER).map((h) => solvedBy(h, recentEnough)))));
    }
    return { pool, contests, solved };
  } catch (err) {
    console.error("[duels] Codeforces did not answer:", err);
    throw new DuelError("Codeforces is not answering. Try again in a minute.", 502);
  }
}

const union = (sets: Set<string>[]) => new Set(sets.flatMap((s) => [...s]));

export const countEligible = (choice: ProblemChoice, source: ProblemSource) =>
  eligibleProblems(source.pool, union(source.solved), { ...choice, contests: source.contests }).length;

export function findProblem(pool: CfProblemCandidate[], id: string): CfProblemCandidate | undefined {
  return pool.find((p) => cfProblemKey(p.contestId, p.index) === id);
}

/** Random problems nobody has solved, leaving out `taken`. */
export function pickRandom(choice: ProblemChoice, source: ProblemSource, taken: string[] = []): PickedDuelProblem[] {
  const picked = pickDuelProblems(source.pool, union([...source.solved, new Set(taken)]), {
    ...choice,
    contests: source.contests,
  });
  if (picked.length) return picked;
  throw new DuelError(
    `Not enough problems rated ${choice.ratingMin}–${choice.ratingMax} that nobody here has solved. It takes a wider range or fewer tags.`,
    422
  );
}

/** The host's own list, in playing order. */
export function ownList(ids: string[], pool: CfProblemCandidate[]): PickedDuelProblem[] {
  return inPlayingOrder(
    ids.map((id) => {
      const problem = findProblem(pool, id);
      if (!problem) throw new DuelError(`Codeforces has no problem ${id}.`, 422);
      return problem;
    })
  );
}

const PENDING = new Set<string | undefined>([undefined, "TESTING", "SUBMITTED"]);
const NOT_A_TRY = new Set(["COMPILATION_ERROR", "SKIPPED"]);

/**
 * What a player sent to these problems during the duel. `checkedAt` is the moment the
 * answer can be trusted up to, or null while a verdict that matters is still missing.
 */
export async function readTries(
  handle: string | null,
  problems: { id: string; problemId: string }[],
  startedAt: Date,
  endsAt: Date
) {
  const asked = new Date();
  const rowOf = new Map(problems.map((p) => [p.problemId, p.id]));
  const relevant = (await submissionsSince(handle, startedAt)).flatMap((s) => {
    const contestId = s.problem.contestId ?? s.contestId;
    const problemId = contestId && rowOf.get(cfProblemKey(contestId, s.problem.index));
    const sentAt = new Date(s.creationTimeSeconds * 1000);
    const inTime = s.creationTimeSeconds >= Math.floor(startedAt.getTime() / 1000) && sentAt <= endsAt;
    return problemId && inTime ? [{ problemId, cfId: s.id, verdict: s.verdict, sentAt }] : [];
  });
  const pending = relevant.some((s) => PENDING.has(s.verdict));
  return {
    checkedAt: !pending || asked.getTime() > endsAt.getTime() + VERDICT_WAIT_MS ? asked : null,
    tries: relevant
      .filter((s) => !PENDING.has(s.verdict) && !NOT_A_TRY.has(s.verdict as string))
      .map(({ verdict, ...s }) => ({ ...s, ok: verdict === "OK" })),
  };
}

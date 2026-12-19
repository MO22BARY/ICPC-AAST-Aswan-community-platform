// src/lib/contests.ts
// Community Contests / Gym Arena — Pure Codeforces Round Dynamic Score Decay Engine,
// Problem Input Parser, and Deterministic Verdict Evaluator.
// Codeforces is the judge: every solve is verified from user.status within [startedAt, endsAt].

import { cfProblemKey, cfProblemUrl, type CfDuelSubmission } from "@/lib/duels";

export const CONTEST_MIN_SCORE_RATIO = 0.3;
export const CONTEST_WRONG_PENALTY = 50;
export const CONTEST_DEFAULT_BASE_POINTS = [500, 1000, 1500, 2000, 2500, 3000] as const;

export function contestProblemLabel(order: number): string {
  return String.fromCharCode(65 + Math.max(0, Math.min(25, order)));
}

/**
 * Parse a Codeforces problem URL or short code (e.g. "1900A", "1900/A",
 * "https://codeforces.com/problemset/problem/1900/A",
 * "https://codeforces.com/contest/1900/problem/B").
 */
export function parseContestProblemInput(
  raw: string
): { contestId: number; index: string; problemId: string; problemUrl: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Match Codeforces URLs
  const urlMatch = trimmed.match(
    /codeforces\.com\/(?:problemset\/problem\/(\d+)\/([A-Za-z0-9]+)|contest\/(\d+)\/problem\/([A-Za-z0-9]+))/i
  );
  if (urlMatch) {
    const cid = Number(urlMatch[1] ?? urlMatch[3]);
    const idx = (urlMatch[2] ?? urlMatch[4]).toUpperCase();
    if (!Number.isInteger(cid) || cid <= 0) return null;
    return {
      contestId: cid,
      index: idx,
      problemId: cfProblemKey(cid, idx),
      problemUrl: cfProblemUrl(cid, idx),
    };
  }

  // Match short code like "1900A", "1900/B", "1900 C1"
  const codeMatch = trimmed.match(/^(\d{1,6})[\s/_-]?([A-Za-z][A-Za-z0-9]{0,2})$/);
  if (codeMatch) {
    const cid = Number(codeMatch[1]);
    const idx = codeMatch[2].toUpperCase();
    if (!Number.isInteger(cid) || cid <= 0) return null;
    return {
      contestId: cid,
      index: idx,
      problemId: cfProblemKey(cid, idx),
      problemUrl: cfProblemUrl(cid, idx),
    };
  }

  return null;
}

/**
 * Codeforces Round-style linear decaying score:
 * - Starts at 100% of `basePoints` at minute 0
 * - Decays linearly down to 30% (`CONTEST_MIN_SCORE_RATIO`) at `durationMinutes`
 * - Subtracts 50 pts per wrong submission (ignoring CE / TESTING), never below the 30% floor
 */
export function computeDecayingProblemScore(input: {
  basePoints: number;
  durationMinutes: number;
  elapsedMinutes: number;
  wrongAttempts?: number;
}): number {
  const base = Math.max(100, Math.round(input.basePoints));
  const duration = Math.max(1, input.durationMinutes);
  const elapsed = Math.max(0, Math.min(duration, input.elapsedMinutes));
  const wrong = Math.max(0, Math.floor(input.wrongAttempts ?? 0));

  const floor = Math.round(base * CONTEST_MIN_SCORE_RATIO);
  const timeDecayed = base - ((base - floor) * elapsed) / duration;
  const afterPenalty = Math.round(timeDecayed - wrong * CONTEST_WRONG_PENALTY);
  return Math.max(floor, afterPenalty);
}

/** Live current point value for a problem at `nowMs` (0 wrong attempts). */
export function currentLiveProblemPoints(input: {
  basePoints: number;
  durationMinutes: number;
  startedAt: Date | string | null;
  nowMs?: number;
}): number {
  if (!input.startedAt) return input.basePoints;
  const startMs =
    typeof input.startedAt === "string" ? Date.parse(input.startedAt) : input.startedAt.getTime();
  const nowMs = input.nowMs ?? Date.now();
  const elapsedMinutes = Math.max(0, (nowMs - startMs) / 60_000);
  return computeDecayingProblemScore({
    basePoints: input.basePoints,
    durationMinutes: input.durationMinutes,
    elapsedMinutes,
    wrongAttempts: 0,
  });
}

export interface ContestProblemSpec {
  id: string;
  problemId: string;
  basePoints: number;
}

export interface ContestParticipantEval {
  participantId: string;
  userId: string;
  totalScore: number;
  solvedCount: number;
  lastSolveAt: Date | null;
  problemResults: {
    problemRowId: string;
    solved: boolean;
    pointsEarned: number;
    wrongAttempts: number;
    solvedAt: Date | null;
    solveMinute: number | null;
  }[];
}

/**
 * Pure deterministic evaluator for one contest participant's Codeforces submissions.
 */
export function evaluateContestParticipant(input: {
  participantId: string;
  userId: string;
  startedAt: Date;
  endsAt: Date;
  durationMinutes: number;
  problems: ContestProblemSpec[];
  submissions: CfDuelSubmission[];
}): ContestParticipantEval {
  const startSec = Math.floor(input.startedAt.getTime() / 1000);
  const endSec = Math.floor(input.endsAt.getTime() / 1000);

  let totalScore = 0;
  let solvedCount = 0;
  let lastSolveAt: Date | null = null;
  const problemResults: ContestParticipantEval["problemResults"] = [];

  for (const prob of input.problems) {
    // Earliest OK submission in [startSec, endSec]
    let earliestOk: CfDuelSubmission | null = null;
    for (const s of input.submissions) {
      if (s.verdict !== "OK") continue;
      const cid = s.problem.contestId ?? s.contestId;
      if (!cid) continue;
      if (cfProblemKey(cid, s.problem.index) !== prob.problemId) continue;
      if (s.creationTimeSeconds < startSec || s.creationTimeSeconds > endSec) continue;
      if (
        !earliestOk ||
        s.creationTimeSeconds < earliestOk.creationTimeSeconds ||
        (s.creationTimeSeconds === earliestOk.creationTimeSeconds && s.id < earliestOk.id)
      ) {
        earliestOk = s;
      }
    }

    const cutoffSec = earliestOk ? earliestOk.creationTimeSeconds : endSec;
    let wrongAttempts = 0;
    for (const s of input.submissions) {
      if (
        !s.verdict ||
        s.verdict === "OK" ||
        s.verdict === "TESTING" ||
        s.verdict === "COMPILATION_ERROR"
      ) {
        continue;
      }
      const cid = s.problem.contestId ?? s.contestId;
      if (!cid) continue;
      if (cfProblemKey(cid, s.problem.index) !== prob.problemId) continue;
      if (s.creationTimeSeconds < startSec || s.creationTimeSeconds > cutoffSec) continue;
      wrongAttempts++;
    }

    if (earliestOk) {
      const elapsedMinutes = Math.max(0, (earliestOk.creationTimeSeconds - startSec) / 60);
      const solveMinute = Math.floor(elapsedMinutes);
      const pointsEarned = computeDecayingProblemScore({
        basePoints: prob.basePoints,
        durationMinutes: input.durationMinutes,
        elapsedMinutes,
        wrongAttempts,
      });
      const solvedAt = new Date(earliestOk.creationTimeSeconds * 1000);
      totalScore += pointsEarned;
      solvedCount++;
      if (!lastSolveAt || solvedAt.getTime() > lastSolveAt.getTime()) {
        lastSolveAt = solvedAt;
      }
      problemResults.push({
        problemRowId: prob.id,
        solved: true,
        pointsEarned,
        wrongAttempts,
        solvedAt,
        solveMinute,
      });
    } else {
      problemResults.push({
        problemRowId: prob.id,
        solved: false,
        pointsEarned: 0,
        wrongAttempts,
        solvedAt: null,
        solveMinute: null,
      });
    }
  }

  return {
    participantId: input.participantId,
    userId: input.userId,
    totalScore,
    solvedCount,
    lastSolveAt,
    problemResults,
  };
}

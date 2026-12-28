// src/lib/handle-verification.ts
// Submission-based Codeforces handle verification.
//
// Instead of asking trainees to edit their Codeforces First Name, the server
// assigns a random classic public problem and a short window. The trainee
// submits intentionally invalid code to that exact problem to trigger a
// COMPILATION_ERROR, and the server confirms ownership via the official
// Codeforces `user.status` API. No HTML scraping, no extra database columns.
import crypto from "node:crypto";
import type { CFSubmission } from "@/lib/codeforces";

export interface VerificationProblem {
  contestId: number;
  index: string;
  name: string;
}

export interface VerificationChallenge {
  contestId: number;
  index: string;
  issuedAt: number; // unix seconds
  expiresAt: number; // unix seconds
}

/**
 * How long somebody has to submit a Compilation Error to the assigned problem. Linking a handle
 * often means signing in to Codeforces on a phone first; a password reset stays short, since it
 * opens an account.
 */
export const LINK_WINDOW_SECONDS = 15 * 60;
export const RESET_WINDOW_SECONDS = 5 * 60;

/** Small clock-skew cushion between our server clock and Codeforces' creationTimeSeconds. */
export const VERIFICATION_CLOCK_SKEW_SECONDS = 30;

/** Classic, permanently public Codeforces problems for fast CE verification. */
export const VERIFICATION_PROBLEMS: readonly VerificationProblem[] = [
  { contestId: 4, index: "A", name: "Watermelon" },
  { contestId: 71, index: "A", name: "Way Too Long Words" },
  { contestId: 231, index: "A", name: "Team" },
  { contestId: 282, index: "A", name: "Bit++" },
  { contestId: 158, index: "A", name: "Next Round" },
  { contestId: 50, index: "A", name: "Domino piling" },
  { contestId: 1, index: "A", name: "Theatre Square" },
  { contestId: 263, index: "A", name: "Beautiful Matrix" },
  { contestId: 112, index: "A", name: "Petya and Strings" },
  { contestId: 339, index: "A", name: "Helpful Maths" },
  { contestId: 236, index: "A", name: "Boy or Girl" },
  { contestId: 266, index: "A", name: "Stones on the Table" },
  { contestId: 791, index: "A", name: "Bear and Big Brother" },
  { contestId: 546, index: "A", name: "Soldier and Bananas" },
  { contestId: 617, index: "A", name: "Elephant" },
  { contestId: 59, index: "A", name: "Word" },
  { contestId: 977, index: "A", name: "Wrong Subtraction" },
  { contestId: 116, index: "A", name: "Tram" },
  { contestId: 41, index: "A", name: "Translation" },
  { contestId: 734, index: "A", name: "Anton and Danik" },
];

export function pickVerificationProblem(): VerificationProblem {
  return VERIFICATION_PROBLEMS[crypto.randomInt(0, VERIFICATION_PROBLEMS.length)];
}

export function findVerificationProblem(
  contestId: number,
  index: string
): VerificationProblem | undefined {
  const upper = index.toUpperCase();
  return VERIFICATION_PROBLEMS.find(
    (p) => p.contestId === contestId && p.index.toUpperCase() === upper
  );
}

export function buildVerificationProblemUrl(contestId: number, index: string): string {
  return `https://codeforces.com/problemset/problem/${contestId}/${index.toUpperCase()}`;
}

export function buildVerificationSubmitUrl(contestId: number, index: string): string {
  return `https://codeforces.com/contest/${contestId}/submit/${index.toUpperCase()}`;
}

export type ChallengePrefix = "CFV1" | "PWV1";

/**
 * Encodes a challenge into the existing `User.verificationCode` string column:
 * `<prefix>:<contestId>:<index>:<issuedAtSec>:<expiresAtSec>`
 * (`CFV1` for handle verification, `PWV1` for password reset so the two flows never collide.)
 */
export function encodeVerificationChallenge(
  challenge: VerificationChallenge,
  prefix: ChallengePrefix = "CFV1"
): string {
  return `${prefix}:${challenge.contestId}:${challenge.index.toUpperCase()}:${challenge.issuedAt}:${challenge.expiresAt}`;
}

/** Decodes a stored challenge string for `expectedPrefix`, or returns null for missing/mismatched tokens. */
export function decodeVerificationChallenge(
  raw: string | null | undefined,
  expectedPrefix: ChallengePrefix = "CFV1"
): VerificationChallenge | null {
  if (!raw) return null;
  const parts = raw.trim().split(":");
  if (parts.length !== 5 || parts[0] !== expectedPrefix) return null;

  const contestId = Number(parts[1]);
  const index = parts[2].toUpperCase();
  const issuedAt = Number(parts[3]);
  const expiresAt = Number(parts[4]);

  if (
    !Number.isInteger(contestId) ||
    contestId <= 0 ||
    !/^[A-Z0-9]+$/.test(index) ||
    !Number.isInteger(issuedAt) ||
    !Number.isInteger(expiresAt) ||
    expiresAt <= issuedAt
  ) {
    return null;
  }

  return { contestId, index, issuedAt, expiresAt };
}

export type SubmissionMatchResult =
  | { status: "matched"; submission: CFSubmission }
  | { status: "testing"; submission: CFSubmission }
  | { status: "wrong_verdict"; submission: CFSubmission }
  | { status: "not_found" };

/**
 * Checks recent Codeforces submissions for a COMPILATION_ERROR on the assigned
 * problem created inside the challenge window.
 */
export function matchVerificationSubmission(
  submissions: CFSubmission[],
  challenge: VerificationChallenge
): SubmissionMatchResult {
  const minTime = challenge.issuedAt - VERIFICATION_CLOCK_SKEW_SECONDS;
  const maxTime = challenge.expiresAt + VERIFICATION_CLOCK_SKEW_SECONDS;
  const targetIndex = challenge.index.toUpperCase();

  let testingMatch: CFSubmission | null = null;
  let wrongVerdictMatch: CFSubmission | null = null;

  for (const sub of submissions) {
    const subContestId = sub.problem?.contestId ?? sub.contestId;
    const subIndex = sub.problem?.index?.toUpperCase();
    if (subContestId !== challenge.contestId || subIndex !== targetIndex) continue;
    if (sub.creationTimeSeconds < minTime || sub.creationTimeSeconds > maxTime) continue;

    if (sub.verdict === "COMPILATION_ERROR") {
      return { status: "matched", submission: sub };
    }
    if (!sub.verdict || sub.verdict === "TESTING") {
      testingMatch ??= sub;
    } else {
      wrongVerdictMatch ??= sub;
    }
  }

  if (testingMatch) return { status: "testing", submission: testingMatch };
  if (wrongVerdictMatch) return { status: "wrong_verdict", submission: wrongVerdictMatch };
  return { status: "not_found" };
}

// src/lib/sync-budget.ts
// The arithmetic behind one solve-sync run, kept out of the route so a roster of
// 200 handles can be walked on paper before it happens in production.
//
// A route file must keep its own `export const maxDuration = 300` literal — that
// is what Vercel's build reads statically — so the ceiling is duplicated here
// and the test suite asserts the two agree.
import { CF_REQUEST_SPACING_MS } from "@/lib/codeforces";

/** The function ceiling Vercel Hobby allows once Fluid Compute is on. */
export const FUNCTION_CEILING_S = 300;

// The sweep owns the wall clock, so it stops short of the ceiling and leaves the
// tail of the budget for its own writes, revalidation and the response.
export const SWEEP_BUDGET_MS = FUNCTION_CEILING_S * 1000 - 60_000;

// One handle costs a single Codeforces request plus the courtesy spacing, which is
// how many rows are worth claiming; the loop still stops on the clock, not here.
export const MAX_HANDLES_PER_RUN = Math.floor(SWEEP_BUDGET_MS / (CF_REQUEST_SPACING_MS + 500));

/**
 * Three quarters of a batch goes to handles waiting on their FIRST sync — those
 * are the ones a trainee can see being wrong. The rest is reserved: without it, a
 * launch-day flood of new signups would freeze every existing rating.
 */
export const FRESH_SHARE_RATIO = 0.75;

export interface BatchPlan {
  /** Handles this run may claim. */
  limit: number;
  /** Of those, how many come from the never-synced cohort. */
  freshShare: number;
  /** And how many are kept for the least-recently-synced cohort. */
  staleShare: number;
}

export function planBatch(limit: number): BatchPlan {
  const freshShare = Math.ceil(limit * FRESH_SHARE_RATIO);
  return { limit, freshShare, staleShare: limit - freshShare };
}

/**
 * `?limit=` lets the admin button trade batch size for progress feedback: "Sync
 * all" posts small batches so the pill can count up instead of staring at a
 * spinner. Returns null for anything that is not a whole number inside the batch
 * the clock can afford, so a typo is refused instead of silently becoming a
 * full-roster run.
 */
export function parseLimit(raw: string | null): number | null {
  if (raw === null) return MAX_HANDLES_PER_RUN;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > MAX_HANDLES_PER_RUN) return null;
  return value;
}

export interface SweepProjection {
  /** Runs needed before every handle has been swept once. */
  passesForFullCoverage: number;
  /** Days a handle waiting on its FIRST sync waits, at one run per day. */
  freshWaitDays: number;
  /** Days an already-synced handle waits for its next pass. */
  staleWaitDays: number;
}

/**
 * Project the waits a roster actually faces. Ratings are not part of this: the
 * `user.info` pass reads the whole roster every run, so a rating is never more
 * than one day stale no matter how deep the solve backlog is.
 */
export function projectRoster(
  neverSynced: number,
  alreadySynced: number,
  plan: BatchPlan = planBatch(MAX_HANDLES_PER_RUN)
): SweepProjection {
  return {
    passesForFullCoverage: Math.ceil((neverSynced + alreadySynced) / plan.limit),
    freshWaitDays: Math.ceil(neverSynced / Math.max(1, plan.freshShare)),
    staleWaitDays: Math.ceil(alreadySynced / Math.max(1, plan.staleShare)),
  };
}

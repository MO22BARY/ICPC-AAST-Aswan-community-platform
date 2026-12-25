// src/lib/duel-rank.ts
// Pure 1v1 Codeforces Duels Elo Rating & Custom Arena Rank Tier Engine.
// Unranked until a player completes at least 1 duel (nothing fabricated).

export const DUEL_ELO_START = 1200;
export const DUEL_ELO_K = 32;
export const DUEL_ELO_FLOOR = 800;

export type DuelTierId =
  | "unranked"
  | "challenger"
  | "contender"
  | "tactician"
  | "vanguard"
  | "gladiator"
  | "champion"
  | "legend";

export interface DuelRankTier {
  id: DuelTierId;
  name: string;
  minRating: number;
  maxRating: number | null;
  /** Text color for handle/rating emphasis in light & dark modes. */
  textClass: string;
}

export const DUEL_RANK_TIERS: DuelRankTier[] = [
  {
    id: "challenger",
    name: "Challenger",
    minRating: 0,
    maxRating: 1099,
    textClass: "text-slate-600 dark:text-slate-300",
  },
  {
    id: "contender",
    name: "Contender",
    minRating: 1100,
    maxRating: 1299,
    textClass: "text-emerald-700 dark:text-emerald-300",
  },
  {
    id: "tactician",
    name: "Tactician",
    minRating: 1300,
    maxRating: 1499,
    textClass: "text-teal-700 dark:text-teal-300",
  },
  {
    id: "vanguard",
    name: "Vanguard",
    minRating: 1500,
    maxRating: 1699,
    textClass: "text-sky-700 dark:text-sky-300",
  },
  {
    id: "gladiator",
    name: "Gladiator",
    minRating: 1700,
    maxRating: 1899,
    textClass: "text-violet-700 dark:text-violet-300",
  },
  {
    id: "champion",
    name: "Champion",
    minRating: 1900,
    maxRating: 2099,
    textClass: "text-amber-700 dark:text-amber-300",
  },
  {
    id: "legend",
    name: "Legend",
    minRating: 2100,
    maxRating: null,
    textClass: "text-rose-700 dark:text-rose-300",
  },
];

export const UNRANKED_DUEL_TIER: DuelRankTier = {
  id: "unranked",
  name: "Unranked",
  minRating: 0,
  maxRating: null,
  textClass: "text-gray-500 dark:text-zinc-400",
};

/** Resolve the Arena Rank Tier for a Duel Elo rating (or Unranked when null). */
export function getDuelRankTier(rating: number | null | undefined): DuelRankTier {
  if (typeof rating !== "number" || !Number.isFinite(rating)) {
    return UNRANKED_DUEL_TIER;
  }
  for (let i = DUEL_RANK_TIERS.length - 1; i >= 0; i--) {
    if (rating >= DUEL_RANK_TIERS[i].minRating) {
      return DUEL_RANK_TIERS[i];
    }
  }
  return DUEL_RANK_TIERS[0];
}

/** The tier above this rating, or null at the top and for a player who has no rating yet. */
export function nextDuelRankTier(rating: number | null | undefined): DuelRankTier | null {
  if (typeof rating !== "number" || !Number.isFinite(rating)) return null;
  return DUEL_RANK_TIERS.find((tier) => tier.minRating > rating) ?? null;
}

export interface DuelEloOutcome {
  challengerBefore: number;
  opponentBefore: number;
  challengerAfter: number;
  opponentAfter: number;
  challengerDelta: number;
  opponentDelta: number;
}

/**
 * Pure 1v1 Elo calculator (K=32, starting at 1200 for unranked players, floor 800).
 * outcome: 1 = challenger wins, 0 = opponent wins, 0.5 = draw.
 */
export function computeDuelElo(input: {
  challengerRating: number | null | undefined;
  opponentRating: number | null | undefined;
  outcome: 1 | 0.5 | 0;
  kFactor?: number;
}): DuelEloOutcome {
  const k = input.kFactor ?? DUEL_ELO_K;
  const cBefore = typeof input.challengerRating === "number" ? input.challengerRating : DUEL_ELO_START;
  const oBefore = typeof input.opponentRating === "number" ? input.opponentRating : DUEL_ELO_START;

  const expectedC = 1 / (1 + Math.pow(10, (oBefore - cBefore) / 400));
  const rawDeltaC = Math.round(k * (input.outcome - expectedC));
  const rawDeltaO = -rawDeltaC;

  const cAfter = Math.max(DUEL_ELO_FLOOR, cBefore + rawDeltaC);
  const oAfter = Math.max(DUEL_ELO_FLOOR, oBefore + rawDeltaO);

  return {
    challengerBefore: cBefore,
    opponentBefore: oBefore,
    challengerAfter: cAfter,
    opponentAfter: oAfter,
    challengerDelta: cAfter - cBefore,
    opponentDelta: oAfter - oBefore,
  };
}

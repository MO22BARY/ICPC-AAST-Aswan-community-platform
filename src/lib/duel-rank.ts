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
  /** Pill surface + border + text styling in light & dark modes. */
  pillClass: string;
  /** Dot / swatch color class for tier legend. */
  dotClass: string;
}

export const DUEL_RANK_TIERS: DuelRankTier[] = [
  {
    id: "challenger",
    name: "Challenger",
    minRating: 0,
    maxRating: 1099,
    textClass: "text-slate-600 dark:text-slate-300",
    pillClass:
      "border-slate-300/80 bg-slate-100/90 text-slate-700 dark:border-slate-500/40 dark:bg-slate-800/70 dark:text-slate-200",
    dotClass: "bg-slate-500 dark:bg-slate-400",
  },
  {
    id: "contender",
    name: "Contender",
    minRating: 1100,
    maxRating: 1299,
    textClass: "text-emerald-700 dark:text-emerald-300",
    pillClass:
      "border-emerald-300/80 bg-emerald-50/90 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
  },
  {
    id: "tactician",
    name: "Tactician",
    minRating: 1300,
    maxRating: 1499,
    textClass: "text-teal-700 dark:text-teal-300",
    pillClass:
      "border-teal-300/80 bg-teal-50/90 text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/50 dark:text-teal-300",
    dotClass: "bg-teal-500",
  },
  {
    id: "vanguard",
    name: "Vanguard",
    minRating: 1500,
    maxRating: 1699,
    textClass: "text-sky-700 dark:text-sky-300",
    pillClass:
      "border-sky-300/80 bg-sky-50/90 text-sky-800 dark:border-sky-500/40 dark:bg-sky-950/50 dark:text-sky-300",
    dotClass: "bg-sky-500",
  },
  {
    id: "gladiator",
    name: "Gladiator",
    minRating: 1700,
    maxRating: 1899,
    textClass: "text-indigo-700 dark:text-indigo-300",
    pillClass:
      "border-indigo-300/80 bg-indigo-50/90 text-indigo-800 dark:border-indigo-400/40 dark:bg-indigo-950/50 dark:text-indigo-300",
    dotClass: "bg-indigo-500",
  },
  {
    id: "champion",
    name: "Champion",
    minRating: 1900,
    maxRating: 2099,
    textClass: "text-amber-700 dark:text-amber-300",
    pillClass:
      "border-amber-300/90 bg-amber-50/90 text-amber-800 dark:border-amber-400/45 dark:bg-amber-950/50 dark:text-amber-300",
    dotClass: "bg-amber-500",
  },
  {
    id: "legend",
    name: "Legend",
    minRating: 2100,
    maxRating: null,
    textClass: "text-rose-700 dark:text-rose-300",
    pillClass:
      "border-rose-400/90 bg-gradient-to-r from-rose-50 via-amber-50/80 to-rose-50 text-rose-800 ring-1 ring-amber-400/40 dark:border-rose-400/50 dark:from-rose-950/70 dark:via-amber-950/50 dark:to-rose-950/70 dark:text-rose-200 dark:ring-amber-400/35",
    dotClass: "bg-rose-500",
  },
];

export const UNRANKED_DUEL_TIER: DuelRankTier = {
  id: "unranked",
  name: "Unranked",
  minRating: 0,
  maxRating: null,
  textClass: "text-gray-500 dark:text-zinc-400",
  pillClass:
    "border-gray-200/90 bg-gray-100/80 text-gray-600 dark:border-zinc-700/80 dark:bg-zinc-800/70 dark:text-zinc-400",
  dotClass: "bg-gray-400 dark:bg-zinc-500",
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

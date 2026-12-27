// src/components/duels/DuelRankBadge.tsx
"use client";

import { DuelRankCrest } from "@/components/duels/DuelRankCrest";
import { getDuelRankTier, nextDuelRankTier } from "@/lib/duel-rank";
import { cn } from "@/lib/utils";

interface DuelRankBadgeProps {
  rating: number | null | undefined;
  /** Crest and number only, for places that list many players. */
  compact?: boolean;
  className?: string;
}

/** A player's duel rank on one line: the tier's crest, its name and the rating. */
export function DuelRankBadge({ rating, compact, className }: DuelRankBadgeProps) {
  const tier = getDuelRankTier(rating);
  return (
    <span
      title={compact ? tier.name : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap align-middle font-sans text-xs font-bold tabular-nums",
        tier.textClass,
        className
      )}
    >
      <DuelRankCrest tier={tier.id} size={18} />
      <span className={cn(compact && "sr-only")}>{tier.name}</span>
      {typeof rating === "number" && <span>{rating}</span>}
    </span>
  );
}

/** The viewer's own rank, with what is left to the next one. */
export function DuelRankCard({ rating }: { rating: number | null | undefined }) {
  const tier = getDuelRankTier(rating);
  const next = nextDuelRankTier(rating);
  return (
    <div className="flex items-center gap-3">
      <DuelRankCrest tier={tier.id} size={46} />
      <div className="min-w-0 leading-tight">
        <p className={cn("text-base font-extrabold", tier.textClass)}>{tier.name}</p>
        {typeof rating === "number" ? (
          <p className="mt-0.5 text-xs text-gray-600 dark:text-zinc-300">
            <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100">{rating}</span>
            {" · "}
            {next ? `${next.minRating - rating} to ${next.name}` : "Top rank"}
          </p>
        ) : (
          <p className="mt-0.5 text-xs text-gray-600 dark:text-zinc-300">Play your first rated duel</p>
        )}
      </div>
    </div>
  );
}

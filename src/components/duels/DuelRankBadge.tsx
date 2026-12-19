// src/components/duels/DuelRankBadge.tsx
"use client";

import { Crown, Shield, Swords } from "lucide-react";
import { getDuelRankTier } from "@/lib/duel-rank";
import { cn } from "@/lib/utils";

interface DuelRankBadgeProps {
  rating: number | null | undefined;
  showRating?: boolean;
  size?: "xs" | "sm";
  className?: string;
}

export function DuelRankBadge({
  rating,
  showRating = true,
  size = "xs",
  className,
}: DuelRankBadgeProps) {
  const tier = getDuelRankTier(rating);
  const Icon =
    tier.id === "legend" || tier.id === "champion"
      ? Crown
      : tier.id === "gladiator" || tier.id === "vanguard"
        ? Swords
        : Shield;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border font-mono font-bold tabular-nums",
        size === "sm" ? "px-2.5 py-0.5 text-[11px]" : "px-2 py-0.5 text-[10px]",
        tier.pillClass,
        className
      )}
    >
      <Icon className={cn(size === "sm" ? "h-3 w-3" : "h-2.5 w-2.5", "shrink-0")} aria-hidden="true" />
      <span>{tier.name}</span>
      {showRating && typeof rating === "number" && (
        <span className="opacity-85">· {rating}</span>
      )}
    </span>
  );
}

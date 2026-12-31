// src/components/dashboard/AchievementMedallion.tsx
"use client";

import { useEffect, useState } from "react";
import { type AchievementBadge } from "@/lib/achievements";
import { cn } from "@/lib/utils";

/**
 * The stickers are 3D medals filmed with Bloodshot, not drawings: `scripts/stickers` holds the
 * film and the way to shoot them again. Each shape has a small still, a large still, and a loop
 * of the medal turning in the light that starts from the very pose of the still.
 */
export function medalPicture(shape: AchievementBadge["shape"], file: "small" | "large" | "loop"): string {
  return `/images/stickers/${shape}-${file}.webp`;
}

export interface AchievementMedallionProps {
  badge: AchievementBadge;
  size?: number;
  locked?: boolean;
  /** Turn the medal in the light. The loop is only fetched when this is first asked for. */
  playing?: boolean;
  className?: string;
}

export function AchievementMedallion({
  badge,
  size = 52,
  locked = false,
  playing = false,
  className,
}: AchievementMedallionProps) {
  const [ready, setReady] = useState(false);
  const [moves, setMoves] = useState(false);

  useEffect(() => {
    setReady(false);
    setMoves(playing && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [playing, badge.shape]);

  return (
    <span
      className={cn(
        "relative block shrink-0 select-none",
        locked ? "opacity-70 grayscale" : "drop-shadow-[0_3px_4px_rgba(9,21,36,0.32)]",
        className
      )}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={medalPicture(badge.shape, "small")}
        srcSet={`${medalPicture(badge.shape, "small")} 128w, ${medalPicture(badge.shape, "large")} 476w`}
        sizes={`${size}px`}
        width={size}
        height={size}
        alt={badge.label}
        draggable={false}
        decoding="async"
        className={cn("h-full w-full", moves && ready && "opacity-0")}
      />
      {moves && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={medalPicture(badge.shape, "loop")}
          alt=""
          aria-hidden="true"
          draggable={false}
          onLoad={() => setReady(true)}
          className={cn("absolute inset-0 h-full w-full", !ready && "opacity-0")}
        />
      )}
    </span>
  );
}

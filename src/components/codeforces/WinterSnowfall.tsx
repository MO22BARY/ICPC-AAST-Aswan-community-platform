// src/components/codeforces/WinterSnowfall.tsx
"use client";

import React from "react";
import { isWinterTheme, useCFTheme } from "@/context/CodeforcesThemeContext";

interface Flake {
  id: number;
  left: number;      // % across viewport
  size: number;      // px
  opacity: number;   // 0..1
  duration: number;  // s
  delay: number;     // negative s so snow is already mid-air on mount
  sway: number;      // px horizontal drift
  blur: number;      // px subtle depth-of-field
}

// Deterministic 3-layer snowfall (distant, mid, foreground) — zero Math.random()
// so SSR/hydration never mismatches, and zero JS animation loops (pure CSS GPU).
const FLAKES: Flake[] = Array.from({ length: 36 }, (_, i) => {
  const layer = i % 3; // 0 = far, 1 = mid, 2 = near
  const left = ((i * 29 + (layer * 13) + 7) % 98) + 1;
  const size = layer === 0 ? 3 + (i % 2) : layer === 1 ? 5 + (i % 2) : 7 + (i % 3);
  const opacity = layer === 0 ? 0.38 : layer === 1 ? 0.58 : 0.78;
  const duration = layer === 0 ? 18 + (i % 5) * 2 : layer === 1 ? 13 + (i % 4) * 2 : 9 + (i % 4) * 1.5;
  const delay = -((i * 1.7) % duration);
  const sway = (i % 2 === 0 ? 1 : -1) * (layer === 0 ? 14 : layer === 1 ? 24 : 34);
  const blur = layer === 2 ? 0.6 : 0;
  return { id: i, left, size, opacity, duration, delay, sway, blur };
});

/**
 * Gentle layered winter snowfall overlay. Active only in the Winter Camp theme,
 * completely non-interactive, and automatically hidden under prefers-reduced-motion.
 */
export function WinterSnowfall() {
  const { theme, snowEnabled } = useCFTheme();
  if (!isWinterTheme(theme) || !snowEnabled) return null;

  return (
    <div
      aria-hidden="true"
      className="winter-snowfall pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {FLAKES.map((flake) => (
        <span
          key={flake.id}
          className="winter-snowflake"
          style={
            {
              left: `${flake.left}%`,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              filter: flake.blur ? `blur(${flake.blur}px)` : undefined,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              "--snow-sway": `${flake.sway}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

// src/components/duels/DuelRankCrest.tsx
"use client";

import { useId, type ReactNode } from "react";
import type { DuelTierId } from "@/lib/duel-rank";
import { cn } from "@/lib/utils";

/** Light, middle and dark of the metal rim, then the top and bottom of the enamel. */
const COLOURS: Record<DuelTierId, [string, string, string, string, string]> = {
  unranked: ["#e5e7eb", "#a1a1aa", "#71717a", "#a1a1aa", "#71717a"],
  challenger: ["#eef2f6", "#94a3b8", "#475569", "#64748b", "#334155"],
  contender: ["#d9f99d", "#4d9f5b", "#14532d", "#16a34a", "#14532d"],
  tactician: ["#ccfbf1", "#2aa79b", "#115e59", "#0d9488", "#134e4a"],
  vanguard: ["#e0f2fe", "#3b9edb", "#075985", "#0284c7", "#0c4a6e"],
  gladiator: ["#ede9fe", "#8b6cf0", "#4c1d95", "#7c3aed", "#3b0f80"],
  champion: ["#fff7d6", "#eab308", "#92400e", "#d97706", "#7c2d12"],
  legend: ["#fff1c2", "#f5b942", "#9f1239", "#e11d48", "#6b0a24"],
};

const solid = { fill: "#fff", stroke: "none" } as const;

/** What each tier earns on its shield: stripes, then a star, swords and crowns. */
const MARKS: Record<DuelTierId, ReactNode> = {
  unranked: <path d="M24 32h16" />,
  challenger: <path d="M22 36l10-9 10 9" />,
  contender: <path d="M22 32l10-9 10 9M22 41l10-9 10 9" />,
  tactician: <path d="M22 28l10-9 10 9M22 36l10-9 10 9M22 44l10-9 10 9" />,
  vanguard: (
    <path
      {...solid}
      d="M32 18l4 8.4 9.2 1.2-6.7 6.4 1.7 9.1-8.2-4.5-8.2 4.5 1.7-9.1-6.7-6.4 9.2-1.200z"
    />
  ),
  gladiator: <path d="M21 19l20 23M43 19L23 42M36.5 43.500l7-6M27.5 43.500l-7-6" />,
  champion: <path {...solid} d="M19 23l6.5 6L32 19l6.5 10 6.5-6-2.5 17h-21z" />,
  legend: (
    <path
      {...solid}
      d="M18 22l7 6.500L32 17l7 11.5 7-6.5-2.5 14.500h-23zM32 39.500l4.5 4.5-4.5 5.5-4.5-5.500z"
    />
  ),
};

/** The left wing; the right one is its mirror. Only the top three tiers have them. */
const WINGS: Partial<Record<DuelTierId, string>> = {
  gladiator: "M8 16l-10 5 10 5zM8 28l-8 5 9 4z",
  champion: "M8 12l-13 6 13 7zM8 26l-10 6 11 5zM10 39l-6 5 9 2z",
  legend: "M8 8L-9 13 8 23zM8 23l-15 6 16 7zM10 37l-10 7 14 3z",
};

interface DuelRankCrestProps {
  tier: DuelTierId;
  /** Height in pixels. */
  size: number;
  /** Every tier takes the winged width, so crests in a list line up. */
  aligned?: boolean;
  className?: string;
}

/** The shield of an arena tier. Decorative: the tier's name is always beside it. */
export function DuelRankCrest({ tier, size, aligned, className }: DuelRankCrestProps) {
  // React wraps the id in colons, which a url(#…) reference does not reliably accept.
  const id = useId().replace(/:/g, "");
  const [light, middle, dark, top, bottom] = COLOURS[tier];
  const wing = WINGS[tier];
  const wide = aligned || !!wing;

  return (
    <svg
      viewBox={wide ? "-10 2 84 62" : "8 2 48 62"}
      height={size}
      width={(size * (wide ? 84 : 48)) / 62}
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}rim`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={light} />
          <stop offset=".5" stopColor={middle} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`${id}enamel`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      {wing && (
        <g fill={`url(#${id}rim)`}>
          <path d={wing} />
          <path d={wing} transform="translate(64 0) scale(-1 1)" />
        </g>
      )}
      <path d="M32 4l23 7.500v20C55 46 44.5 55.5 32 61 19.5 55.5 9 46 9 31.500v-20z" fill={`url(#${id}rim)`} />
      <path
        d="M32 9.500l18 5.800v16.400C50 43 42 50.5 32 55.3 22 50.5 14 43 14 31.700V15.300z"
        fill={`url(#${id}enamel)`}
      />
      <path d="M32 9.500v45.800C22 50.5 14 43 14 31.700V15.300z" fill="#fff" opacity=".13" />
      <g fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        {MARKS[tier]}
      </g>
    </svg>
  );
}

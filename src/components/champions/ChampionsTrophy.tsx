// src/components/champions/ChampionsTrophy.tsx
// The Root Cup: a golden binary tree on a dark plinth, eight leaves holding up one root.
import React, { useId } from "react";
import { CUP_NAME } from "@/lib/champions-league";
import { COMMUNITY } from "@/config/community";

/** Rows of nodes from the root down: height, radius, places across. */
const ROWS = [
  { y: 30, r: 19, xs: [110] },
  { y: 86, r: 12.5, xs: [62, 158] },
  { y: 138, r: 10, xs: [38, 86, 134, 182] },
  { y: 186, r: 8, xs: [26, 50, 74, 98, 122, 146, 170, 194] },
];
const BRANCHES = ROWS.slice(1).flatMap((row, d) =>
  row.xs.map((x, i) => ({ x1: x, y1: row.y, x2: ROWS[d].xs[i >> 1], y2: ROWS[d].y, width: 9 - d * 2 }))
);

export function ChampionsTrophy({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const url = (name: string) => `url(#${id}${name})`;
  return (
    <svg viewBox="0 0 220 282" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}b`} cx="36%" cy="28%" r="78%">
          <stop offset="0" stopColor="#fffbe6" />
          <stop offset="0.3" stopColor="#ffe07a" />
          <stop offset="0.68" stopColor="#d99a1e" />
          <stop offset="1" stopColor="#7c4a06" />
        </radialGradient>
        <linearGradient id={`${id}p`} x1="14" y1="0" x2="206" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8a5608" />
          <stop offset="0.22" stopColor="#ffe28a" />
          <stop offset="0.45" stopColor="#d99a1e" />
          <stop offset="0.72" stopColor="#fff0b8" />
          <stop offset="1" stopColor="#7c4a06" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="206" x2="0" y2="270" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1f4030" />
          <stop offset="1" stopColor="#0a1710" />
        </linearGradient>
      </defs>

      {/* Each rod: its dark side, the gold, and the light along its edge. */}
      <g strokeLinecap="round">
        {BRANCHES.map((b, i) => (
          <g key={i}>
            <path d={`M${b.x1} ${b.y1}L${b.x2} ${b.y2}`} stroke="#6b3f05" strokeWidth={b.width + 1.6} />
            <path d={`M${b.x1} ${b.y1}L${b.x2} ${b.y2}`} stroke="#e0a42a" strokeWidth={b.width - 0.6} />
            <path
              d={`M${b.x1 - b.width * 0.2} ${b.y1}L${b.x2 - b.width * 0.2} ${b.y2}`}
              stroke="#fff0b8"
              strokeWidth={b.width * 0.26}
            />
          </g>
        ))}
      </g>

      {/* Plinth */}
      <rect x="14" y="194" width="192" height="12" rx="4" fill={url("p")} />
      <path d="M26 206H194L202 262H18Z" fill={url("s")} />
      <path d="M26 206H194L195 212H25Z" fill="#000" opacity="0.35" />
      <rect x="10" y="262" width="200" height="14" rx="4" fill={url("p")} />
      <g fill="#ffe28a" textAnchor="middle" style={{ fontFamily: "inherit" }}>
        <text x="110" y="236" fontSize="21" fontWeight="800" letterSpacing="2">
          {CUP_NAME.toUpperCase()}
        </text>
        <text x="110" y="253" fontSize="10.500" fontWeight="600" opacity="0.85">
          {COMMUNITY.name.length > 26 ? COMMUNITY.shortName : COMMUNITY.name}
        </text>
      </g>

      {ROWS.map((row) =>
        row.xs.map((x) => (
          <g key={`${row.y}-${x}`}>
            <circle cx={x} cy={row.y} r={row.r} fill={url("b")} />
            <ellipse cx={x - row.r * 0.3} cy={row.y - row.r * 0.42} rx={row.r * 0.3} ry={row.r * 0.18} fill="#fff" opacity="0.85" />
          </g>
        ))
      )}
    </svg>
  );
}

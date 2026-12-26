// src/components/champions/ChampionsTrophy.tsx
// The Root Cup: a cut emerald, the root, held up by golden branches on a dark plinth.
import React, { useId } from "react";
import { CUP_NAME } from "@/lib/champions-league";
import { COMMUNITY } from "@/config/community";

const BRANCHES =
  "M120 208V170M120 172C76 161 54 128 60 84M120 172C164 161 186 128 180 84M120 172C99 159 88 143 86 126M120 172C141 159 152 143 154 126";
/** The gem's faces, each with its own shade, as light from the upper left would leave them. */
const FACES = [
  ["M120 12L66 62L97 62Z", "#8ff5b8"],
  ["M120 12L97 62L143 62Z", "#d9ffe8"],
  ["M120 12L143 62L174 62Z", "#3fd683"],
  ["M66 62L97 62L120 150Z", "#3ddc84"],
  ["M97 62L143 62L120 150Z", "#1fa862"],
  ["M143 62L174 62L120 150Z", "#0a6b3c"],
];

export function ChampionsTrophy({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const url = (name: string) => `url(#${id}${name})`;
  return (
    <svg viewBox="36 6 168 280" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}b`} cx="36%" cy="28%" r="78%">
          <stop offset="0" stopColor="#fffbe6" />
          <stop offset="0.3" stopColor="#ffe07a" />
          <stop offset="0.68" stopColor="#d99a1e" />
          <stop offset="1" stopColor="#7c4a06" />
        </radialGradient>
        <linearGradient id={`${id}v`} x1="0" y1="80" x2="0" y2="208" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="0.5" stopColor="#e0a42a" />
          <stop offset="1" stopColor="#8a5608" />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="44" y1="0" x2="196" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8a5608" />
          <stop offset="0.22" stopColor="#ffe28a" />
          <stop offset="0.45" stopColor="#d99a1e" />
          <stop offset="0.72" stopColor="#fff0b8" />
          <stop offset="1" stopColor="#7c4a06" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="226" x2="0" y2="272" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1f4030" />
          <stop offset="1" stopColor="#0a1710" />
        </linearGradient>
      </defs>

      <g strokeLinecap="round">
        <path d={BRANCHES} stroke="#5f3804" strokeWidth="13" />
        <path d={BRANCHES} stroke={url("v")} strokeWidth="9.500" />
        <path d={BRANCHES} stroke="#fff6d2" strokeWidth="1.600" opacity="0.7" transform="translate(-2 -1)" />
      </g>

      <g stroke="#eafff2" strokeWidth="1.200" strokeLinejoin="round">
        {FACES.map(([d, fill]) => (
          <path key={d} d={d} fill={fill} />
        ))}
      </g>
      <path d="M90 50L108 30" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.8" />

      {[
        [60, 82, 11],
        [180, 82, 11],
        [86, 124, 9],
        [154, 124, 9],
      ].map(([x, y, r]) => (
        <circle key={`${x}`} cx={x} cy={y} r={r} fill={url("b")} />
      ))}

      {/* Plinth */}
      <path d="M97 206H143L156 226H84Z" fill={url("p")} />
      <path d="M58 226H182L190 272H50Z" fill={url("s")} />
      <rect x="54" y="222" width="132" height="7" rx="3.500" fill={url("p")} />
      <rect x="42" y="270" width="156" height="13" rx="4" fill={url("p")} />
      <g fill="#ffe28a" textAnchor="middle" style={{ fontFamily: "inherit" }}>
        <text x="120" y="249" fontSize="17" fontWeight="800" letterSpacing="1.200">
          {CUP_NAME.toUpperCase()}
        </text>
        <text x="120" y="263" fontSize="9" fontWeight="600" opacity="0.85">
          {COMMUNITY.name.length > 24 ? COMMUNITY.shortName : COMMUNITY.name}
        </text>
      </g>
    </svg>
  );
}

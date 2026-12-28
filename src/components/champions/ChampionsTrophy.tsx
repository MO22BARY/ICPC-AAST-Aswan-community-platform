// src/components/champions/ChampionsTrophy.tsx
// The big-eared silver cup: a wide-shouldered body running down to a narrow stem, and two
// thin handles that curl over the lip and fall outside it. Our own engraving on the front.
import React, { useId } from "react";
import { COMMUNITY } from "@/config/community";

const BODY =
  "M37 64V71C27 72 20 74 19 78C18 104 22 126 30 150C39 176 50 197 55 216H105C110 197 121 176 130 150C138 126 142 104 141 78C140 74 133 72 123 71V64Z";
const EAR = "M39 67C24 57 23 47 35 39C49 30 54 18 47 10C39 1 16 4 9 28C2 56 7 100 19 136C26 157 35 172 44 184";

const OWNER = COMMUNITY.name.length > 20 ? COMMUNITY.shortName : COMMUNITY.name;
/** Every device has its own font, some much wider, so the engraving is set to one length and never runs off the cup. */
const engraved = (length: number) => ({ textLength: length, lengthAdjust: "spacingAndGlyphs" }) as const;

export function ChampionsTrophy({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const url = (name: string) => `url(#${id}${name})`;
  const ear = (
    <g strokeLinecap="round" fill="none">
      <path d={EAR} stroke="#26324d" strokeWidth="6.600" />
      <path d={EAR} stroke={url("e")} strokeWidth="5" />
      <path d={EAR} stroke="#fff" strokeWidth="1.100" opacity="0.85" transform="translate(-1 -0.600)" />
    </g>
  );
  /** Polished silver mirrors the ground: hard edges between bright and dark. */
  const chrome = (name: string, from: number, to: number) => (
    <linearGradient id={`${id}${name}`} x1={from} y1="0" x2={to} y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stopColor="#5d6a86" />
      <stop offset="0.08" stopColor="#a9b5cb" />
      <stop offset="0.14" stopColor="#8a97b2" />
      <stop offset="0.16" stopColor="#f4f8ff" />
      <stop offset="0.42" stopColor="#ffffff" />
      <stop offset="0.62" stopColor="#d5deee" />
      <stop offset="0.66" stopColor="#66738f" />
      <stop offset="0.8" stopColor="#465270" />
      <stop offset="0.83" stopColor="#f1f5fc" />
      <stop offset="0.93" stopColor="#ccd6e8" />
      <stop offset="0.96" stopColor="#65728e" />
      <stop offset="1" stopColor="#333f5a" />
    </linearGradient>
  );
  return (
    <svg viewBox="0 0 160 282" className={className} fill="none" aria-hidden="true">
      <defs>
        {chrome("b", 19, 141)}
        {chrome("n", 35, 125)}
        {chrome("s", 54, 106)}
        {chrome("f", 26, 134)}
        {/* The engraving turns light where it crosses the dark reflection. */}
        <linearGradient id={`${id}g`} x1="19" y1="0" x2="141" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0.645" stopColor="#34426a" />
          <stop offset="0.655" stopColor="#eef4ff" />
          <stop offset="0.815" stopColor="#eef4ff" />
          <stop offset="0.825" stopColor="#34426a" />
        </linearGradient>
        <linearGradient id={`${id}e`} x1="4" y1="4" x2="50" y2="184" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.14" stopColor="#8d9ab5" />
          <stop offset="0.24" stopColor="#f2f6fd" />
          <stop offset="0.45" stopColor="#8f9cb8" />
          <stop offset="0.7" stopColor="#e6edf8" />
          <stop offset="1" stopColor="#5b6883" />
        </linearGradient>
        <linearGradient id={`${id}v`} x1="0" y1="64" x2="0" y2="216" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0f1a3a" stopOpacity="0.35" />
          <stop offset="0.08" stopColor="#0f1a3a" stopOpacity="0" />
          <stop offset="0.6" stopColor="#1c3a86" stopOpacity="0.08" />
          <stop offset="1" stopColor="#0f1f55" stopOpacity="0.6" />
        </linearGradient>
      </defs>

      {/* The ears, behind the body so their ends tuck in. */}
      {ear}
      <g transform="matrix(-1 0 0 1 160 0)">{ear}</g>

      {/* Lip and neck */}
      <path d="M36 42C31 48 32 54 38 58L37 66H123L122 58C128 54 129 48 124 42Z" fill={url("n")} />
      <path d="M37 58C52 65 108 65 123 58V67C108 73 52 73 37 67Z" fill="#26324d" opacity="0.6" />
      <path d="M33 50C48 58 112 58 127 50" stroke="#fff" strokeWidth="1.200" opacity="0.8" />
      <ellipse cx="80" cy="41" rx="45" ry="7.500" fill={url("n")} />
      <ellipse cx="80" cy="40.500" rx="40.500" ry="5.200" fill="#141d38" />
      <path d="M40 42a40 5 0 0 0 80 0" stroke="#fff" strokeWidth="1" opacity="0.8" />

      {/* Body */}
      <path d={BODY} fill={url("b")} stroke="#26324d" strokeWidth="0.800" />
      <path d={BODY} fill={url("v")} />
      <path d="M20 78C44 85 116 85 140 78" stroke="#fff" strokeWidth="1.400" opacity="0.9" />
      <path d="M20 80C44 87 116 87 140 80" stroke="#26324d" strokeWidth="0.800" opacity="0.45" />

      {/* Engraving, set on the curve of the body */}
      <path id={`${id}t`} d="M23 112C48 121 112 121 137 112" />
      <path id={`${id}u`} d="M27 126C50 135 110 135 133 126" />
      <g fill={url("g")} fontWeight="800" textAnchor="middle" style={{ fontFamily: "inherit" }}>
        <text fontSize="13" letterSpacing="1">
          <textPath href={`#${id}t`} startOffset="50%" {...engraved(86)}>
            CHAMPIONS
          </textPath>
        </text>
        <text fontSize="8.500" letterSpacing="0.800">
          <textPath href={`#${id}u`} startOffset="50%" {...engraved(Math.min(94, OWNER.length * 6.3))}>
            {OWNER.toUpperCase()}
          </textPath>
        </text>
      </g>

      {/* Ring, stem and foot */}
      <path d="M54 214C52 218 52 221 55 224H105C108 221 108 218 106 214Z" fill={url("s")} stroke="#26324d" strokeWidth="0.600" />
      <path d="M59 224C62 242 54 251 33 257C27 259 27 262 27 265C40 272 120 272 133 265C133 262 133 259 127 257C106 251 98 242 101 224Z" fill={url("f")} stroke="#26324d" strokeWidth="0.600" />
      <path d="M59 224H101L100.500 231C88 234 72 234 59.500 231Z" fill="#26324d" opacity="0.55" />
      <path d="M27 263C27 276 133 276 133 263C120 270 40 270 27 263Z" fill={url("f")} stroke="#26324d" strokeWidth="0.600" />
      <path d="M27 263.500C40 270.500 120 270.500 133 263.500" stroke="#fff" strokeWidth="1.200" opacity="0.9" />
    </svg>
  );
}

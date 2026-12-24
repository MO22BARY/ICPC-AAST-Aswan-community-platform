// src/components/champions/ChampionsTrophy.tsx
// The cup with the big ears: a tall silver urn whose two handles leave the neck, rise over
// the lip and come back low on the body. Our own engraving, no competition's marks on it.
import React, { useId } from "react";

const BODY =
  "M62 30C64 42 70 50 71 60C72 71 59 79 57 98C54 128 70 164 84 190C89 200 91 208 91 217H109C109 208 111 200 116 190C130 164 146 128 143 98C141 79 128 71 129 60C130 50 136 42 138 30Z";
const EAR = "M69 53C62 33 44 15 26 20C4 27 4 66 13 94C23 125 47 150 79 166";

export function ChampionsTrophy({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const url = (name: string) => `url(#${id}${name})`;
  const ear = (
    <g strokeLinecap="round" fill="none">
      <path d={EAR} stroke="#39445e" strokeWidth="11.500" />
      <path d={EAR} stroke={url("e")} strokeWidth="9.500" />
      <path d={EAR} stroke="#fff" strokeWidth="1.800" opacity="0.75" transform="translate(-1.800 -1)" />
    </g>
  );
  return (
    <svg viewBox="0 0 200 270" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}s`} x1="56" y1="0" x2="144" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4a5670" />
          <stop offset="0.09" stopColor="#aab6cc" />
          <stop offset="0.22" stopColor="#ffffff" />
          <stop offset="0.38" stopColor="#ccd5e4" />
          <stop offset="0.54" stopColor="#8f9bb5" />
          <stop offset="0.66" stopColor="#dbe3f0" />
          <stop offset="0.77" stopColor="#ffffff" />
          <stop offset="0.89" stopColor="#8794b0" />
          <stop offset="1" stopColor="#39445e" />
        </linearGradient>
        <linearGradient id={`${id}e`} x1="10" y1="14" x2="76" y2="168" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="#c6d0e2" />
          <stop offset="0.52" stopColor="#8491ad" />
          <stop offset="0.7" stopColor="#eef3fa" />
          <stop offset="1" stopColor="#66738e" />
        </linearGradient>
        <linearGradient id={`${id}v`} x1="0" y1="30" x2="0" y2="217" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1b2540" stopOpacity="0.15" />
          <stop offset="0.17" stopColor="#1b2540" stopOpacity="0.4" />
          <stop offset="0.31" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="0.6" stopColor="#1b2540" stopOpacity="0" />
          <stop offset="1" stopColor="#1b2540" stopOpacity="0.55" />
        </linearGradient>
      </defs>

      {/* The ears, behind the body so their ends tuck in. */}
      {ear}
      <g transform="matrix(-1 0 0 1 200 0)">{ear}</g>

      <path d={BODY} fill={url("s")} />
      <path d={BODY} fill={url("v")} />
      {/* A long highlight down the belly. */}
      <path d="M67 96C64 124 76 156 90 182C81 152 75 124 77 96Z" fill="#fff" opacity="0.7" />

      {/* Lip */}
      <ellipse cx="100" cy="29" rx="40" ry="7.500" fill={url("s")} />
      <ellipse cx="100" cy="28" rx="36" ry="5.200" fill="#26304b" />
      <path d="M64.500 29.500a35.500 5 0 0 0 71 0" stroke="#fff" strokeWidth="1" opacity="0.7" />
      {/* Collar where the neck meets the belly */}
      <path d="M70.500 63C82 68 118 68 129.500 63" stroke="#fff" strokeWidth="2" opacity="0.85" />
      <path d="M69.500 66.500C82 72 118 72 130.500 66.500" stroke="#33405c" strokeWidth="1.200" opacity="0.7" />

      {/* Engraving, set on the curve of the belly */}
      <path id={`${id}t`} d="M60 102C78 112 122 112 140 102" />
      <path id={`${id}u`} d="M62 116C80 126 120 126 138 116" />
      <g fill="#24304d" fontWeight="800" textAnchor="middle" style={{ fontFamily: "inherit" }}>
        <text fontSize="10.500" letterSpacing="0.700">
          <textPath href={`#${id}t`} startOffset="50%">
            CHAMPIONS
          </textPath>
        </text>
        <text fontSize="6.800" letterSpacing="0.700">
          <textPath href={`#${id}u`} startOffset="50%">
            ICPC AAST ASWAN
          </textPath>
        </text>
      </g>

      {/* Knop, foot and base */}
      <ellipse cx="100" cy="217" rx="13.500" ry="4.500" fill={url("s")} stroke="#39445e" strokeWidth="0.600" />
      <path d="M91 220C90 231 81 237 70 242H130C119 237 110 231 109 220Z" fill={url("s")} />
      <path d="M66 242H134V252C134 257 66 257 66 252Z" fill={url("s")} />
      <path d="M66 242.500H134" stroke="#fff" strokeWidth="1.200" opacity="0.8" />
    </svg>
  );
}

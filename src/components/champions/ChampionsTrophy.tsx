// src/components/champions/ChampionsTrophy.tsx
// The Champions League: a tall silver cup with two sweeping handles, a band of blue enamel set with
// stars, and the name engraved across its body.
import React, { useId } from "react";
import { CUP_NAME } from "@/lib/champions-league";
import { COMMUNITY } from "@/config/community";

const BODY =
  "M37 60C36 66 29 70 22 74C18 77 18 84 18.500 92C20 122 29 150 40 173C47 188 52 200 55 214H105C108 200 113 188 120 173C131 150 140 122 141.500 92C142 84 142 77 138 74C131 70 124 66 123 60Z";
const EAR = "M39 64C25 58 20 46 32 36C44 26 47 13 37 8C24 2 9 18 6 46C3 82 11 118 25 146C32 160 39 170 47 180";
/** The enamel band follows the body round. */
const BAND = "M20.500 108C48 120 112 120 139.500 108C138 116 136 124 133 131C108 142 52 142 27 131C24 124 22 116 20.500 108Z";
const STARS = [
  [36, 124.500, 3.400],
  [57, 129, 4.200],
  [80, 130.500, 5],
  [103, 129, 4.200],
  [124, 124.500, 3.400],
];
const starPath = (x: number, y: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, k) => {
    const a = (k * Math.PI) / 5 - Math.PI / 2;
    const reach = k % 2 ? r * 0.42 : r;
    return `${(x + Math.cos(a) * reach).toFixed(2)} ${(y + Math.sin(a) * reach).toFixed(2)}`;
  }).join("L")}Z`;

export function ChampionsTrophy({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const url = (name: string) => `url(#${id}${name})`;
  const ear = (
    <g strokeLinecap="round" fill="none">
      <path d={EAR} stroke="#1c2750" strokeWidth="8.200" />
      <path d={EAR} stroke={url("e")} strokeWidth="6.600" />
      <path d={EAR} stroke="#fff" strokeWidth="1.500" opacity="0.9" transform="translate(-1.300 -0.600)" />
    </g>
  );
  /** Polished silver mirrors the night ground: soft light from the left, a dark sky on the right. */
  const chrome = (name: string, from: number, to: number) => (
    <linearGradient id={`${id}${name}`} x1={from} y1="0" x2={to} y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stopColor="#55648f" />
      <stop offset="0.07" stopColor="#b4c1df" />
      <stop offset="0.13" stopColor="#8290b6" />
      <stop offset="0.18" stopColor="#f3f7ff" />
      <stop offset="0.36" stopColor="#ffffff" />
      <stop offset="0.6" stopColor="#ccd7ef" />
      <stop offset="0.7" stopColor="#7483ad" />
      <stop offset="0.8" stopColor="#4a598a" />
      <stop offset="0.86" stopColor="#dfe8fb" />
      <stop offset="0.93" stopColor="#b9c6e3" />
      <stop offset="1" stopColor="#36447a" />
    </linearGradient>
  );
  return (
    <svg viewBox="-4 2 168 278" className={className} fill="none" aria-hidden="true">
      <defs>
        {chrome("b", 18, 142)}
        {chrome("n", 35, 125)}
        {chrome("s", 52, 108)}
        {chrome("f", 26, 134)}
        <linearGradient id={`${id}e`} x1="4" y1="4" x2="50" y2="184" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.16" stopColor="#95a4cb" />
          <stop offset="0.28" stopColor="#f2f6ff" />
          <stop offset="0.5" stopColor="#8c9bc4" />
          <stop offset="0.72" stopColor="#e6edfc" />
          <stop offset="1" stopColor="#53628f" />
        </linearGradient>
        <linearGradient id={`${id}v`} x1="0" y1="62" x2="0" y2="214" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0f1a4a" stopOpacity="0.35" />
          <stop offset="0.12" stopColor="#0f1a4a" stopOpacity="0" />
          <stop offset="0.6" stopColor="#1c3a9e" stopOpacity="0.06" />
          <stop offset="1" stopColor="#0f1f66" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={`${id}m`} x1="20" y1="0" x2="140" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0a1c6b" />
          <stop offset="0.3" stopColor="#3b6cff" />
          <stop offset="0.6" stopColor="#1c3fc4" />
          <stop offset="1" stopColor="#081650" />
        </linearGradient>
      </defs>

      {/* The handles, behind the body so their ends tuck in. */}
      {ear}
      <g transform="matrix(-1 0 0 1 160 0)">{ear}</g>

      {/* Lip and neck */}
      <path d="M36 40C31 46 32 52 38 56L37 64H123L122 56C128 52 129 46 124 40Z" fill={url("n")} />
      <path d="M37.500 56C52 63 108 63 122.500 56L123 64C108 71 52 71 37 64Z" fill="#1c2750" opacity="0.5" />
      <path d="M33 48C48 56 112 56 127 48" stroke="#fff" strokeWidth="1.200" opacity="0.8" />
      <ellipse cx="80" cy="39" rx="45" ry="7.500" fill={url("n")} />
      <ellipse cx="80" cy="38.500" rx="40.500" ry="5.200" fill="#0b1440" />
      <path d="M40 40a40 5 0 0 0 80 0" stroke="#fff" strokeWidth="1" opacity="0.8" />

      {/* Body */}
      <path d={BODY} fill={url("b")} stroke="#1c2750" strokeWidth="0.800" />
      <path d={BODY} fill={url("v")} />
      <path d="M20 78C46 88 114 88 140 78" stroke="#fff" strokeWidth="1.400" opacity="0.9" />

      <g fill="#16255f" textAnchor="middle" style={{ fontFamily: "inherit" }}>
        <path id={`${id}t`} d="M22 97C48 108 112 108 138 97" fill="none" />
        <text fontSize={CUP_NAME.length > 10 ? 10.8 : 16.5} fontWeight="900" letterSpacing="0.500" stroke="#f4f8ff" strokeWidth="2.600" paintOrder="stroke">
          <textPath href={`#${id}t`} startOffset="50%">
            {CUP_NAME.toUpperCase()}
          </textPath>
        </text>
      </g>

      {/* The enamel band and its stars */}
      <path d={BAND} fill={url("m")} />
      <path d="M20.500 108C48 120 112 120 139.500 108M27 131C52 142 108 142 133 131" stroke="#f4f8ff" strokeWidth="1.600" />
      {STARS.map(([x, y, r]) => (
        <path key={x} d={starPath(x, y, r)} fill="#fff" />
      ))}

      <path id={`${id}u`} d="M33 150C56 158 104 158 127 150" />
      <text textAnchor="middle" fontSize="7.200" fontWeight="800" fill="#16255f" stroke="#f4f8ff" strokeWidth="1.800" paintOrder="stroke" style={{ fontFamily: "inherit" }}>
        <textPath href={`#${id}u`} startOffset="50%">
          {(COMMUNITY.name.length > 20 ? COMMUNITY.shortName : COMMUNITY.name).toUpperCase()}
        </textPath>
      </text>
      {/* One long light down the left of the body */}
      <path d="M44 84C45 118 53 152 63 190" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" opacity="0.38" />

      {/* Ring, stem and foot */}
      <rect x="51" y="211" width="58" height="10" rx="5" fill={url("s")} stroke="#1c2750" strokeWidth="0.700" />
      <path d="M59 221C62 239 54 248 33 254C27 256 27 259 27 262H133C133 259 133 256 127 254C106 248 98 239 101 221Z" fill={url("f")} />
      <path d="M59 221H101L100.500 228C88 231 72 231 59.500 228Z" fill="#1c2750" opacity="0.5" />
      <path d="M27 260C27 275 133 275 133 260C120 268 40 268 27 260Z" fill={url("m")} stroke="#1c2750" strokeWidth="0.700" />
      <path d="M27 260.500C40 268 120 268 133 260.500" stroke="#fff" strokeWidth="1.300" opacity="0.9" />
    </svg>
  );
}

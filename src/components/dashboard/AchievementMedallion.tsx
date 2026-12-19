// src/components/dashboard/AchievementMedallion.tsx
"use client";

import { useId } from "react";
import { type AchievementBadge } from "@/lib/achievements";
import { cn } from "@/lib/utils";

export interface AchievementMedallionProps {
  badge: AchievementBadge;
  size?: number;
  locked?: boolean;
  className?: string;
}

/**
 * Handcrafted sculpted SVG medallions & enamel pins.
 * Each badge shape uses unique gradient/path IDs via `useId()` so multiple
 * medallions on the same page (and inside the detail modal) never collide,
 * and every SVG is self-contained for crisp 2x PNG export.
 */
export function AchievementMedallion({
  badge,
  size = 52,
  locked = false,
  className,
}: AchievementMedallionProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `g-${uid}`;
  const rimId = `r-${uid}`;
  const shineId = `s-${uid}`;
  const shadowId = `sh-${uid}`;
  const outerRingId = `or-${uid}`;
  const innerRingId = `ir-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={badge.label}
      className={cn(
        "select-none shrink-0",
        locked && "grayscale opacity-45",
        className
      )}
    >
      <defs>
        <filter id={shadowId} x="-15%" y="-12%" width="130%" height="134%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#091524" floodOpacity="0.28" />
        </filter>
        <linearGradient id={shineId} x1="15%" y1="5%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
          <stop offset="35%" stopColor="#ffffff" stopOpacity="0.14" />
          <stop offset="65%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.24" />
        </linearGradient>
        <path
          id={outerRingId}
          d="M 80,80 m -56,0 a 56,56 0 1,1 112,0 a 56,56 0 1,1 -112,0"
        />
        <path
          id={innerRingId}
          d="M 80,80 m -42,0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0"
        />
      </defs>

      {badge.shape === "pioneer-coin" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <radialGradient id={gradId} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#eef4f9" />
              <stop offset="100%" stopColor="#cbd8e4" />
            </radialGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#94b3c9" />
              <stop offset="100%" stopColor="#e2edf5" />
            </linearGradient>
          </defs>
          <circle cx="80" cy="80" r="70" fill={`url(#${gradId})`} stroke={`url(#${rimId})`} strokeWidth="4" />
          <circle cx="80" cy="80" r="64" stroke="#9bb2c5" strokeOpacity="0.35" strokeWidth="1" />
          <text
            fill="#475569"
            fontSize="9.2"
            fontWeight="800"
            letterSpacing="1.6"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            <textPath href={`#${outerRingId}`} startOffset="0%">
              {badge.ringText}
            </textPath>
          </text>
          <text
            fill="#64748b"
            fillOpacity="0.72"
            fontSize="6.4"
            fontWeight="700"
            letterSpacing="1.2"
            fontFamily="ui-monospace, monospace"
          >
            <textPath href={`#${innerRingId}`} startOffset="6%">
              WINTER CAMP 2027 • CODEFORCES VERIFIED •
            </textPath>
          </text>
          <circle cx="80" cy="80" r="30" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          {/* ICPC 3-bar emblem + verified check */}
          <rect x="65" y="75" width="7" height="17" rx="2" fill="#f59e0b" />
          <rect x="76.5" y="65" width="7" height="27" rx="2" fill="#0284c7" />
          <rect x="88" y="71" width="7" height="21" rx="2" fill="#e11d48" />
          <circle cx="96" cy="64" r="8" fill="#10b981" stroke="#ffffff" strokeWidth="2" />
          <path d="M92.5 64 L95 66.5 L99.5 61.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="80" cy="80" r="70" fill={`url(#${shineId})`} />
        </g>
      )}

      {badge.shape === "royal-coin" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <radialGradient id={gradId} cx="32%" cy="25%" r="75%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="48%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </radialGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#fde68a" />
            </linearGradient>
          </defs>
          <circle cx="80" cy="80" r="70" fill={`url(#${gradId})`} stroke={`url(#${rimId})`} strokeWidth="5" />
          <circle cx="80" cy="80" r="62" stroke="#fef3c7" strokeOpacity="0.6" strokeWidth="1.2" strokeDasharray="3 3" />
          <text
            fill="#fffbeb"
            fontSize="8.8"
            fontWeight="800"
            letterSpacing="1.6"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            <textPath href={`#${outerRingId}`} startOffset="0%">
              {badge.ringText}
            </textPath>
          </text>
          <circle cx="80" cy="80" r="36" fill="#451a03" fillOpacity="0.34" stroke="#fde68a" strokeWidth="1.5" />
          {/* Crown */}
          <path
            d="M58 84 L62 63 L72 73 L80 57 L88 73 L98 63 L102 84 Z"
            fill="#fef08a"
            stroke="#92400e"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <rect x="59" y="86" width="42" height="6" rx="3" fill="#fde68a" />
          <text
            x="80"
            y="108"
            textAnchor="middle"
            fill="#fef9c3"
            fontSize="13"
            fontWeight="900"
            fontFamily="ui-monospace, monospace"
          >
            {badge.centerLabel ?? "#1"}
          </text>
          <circle cx="80" cy="80" r="70" fill={`url(#${shineId})`} />
        </g>
      )}

      {badge.shape === "triangle-pin" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <linearGradient id={gradId} x1="20%" y1="10%" x2="80%" y2="95%">
              <stop offset="0%" stopColor="#fed7aa" />
              <stop offset="45%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff7ed" />
              <stop offset="100%" stopColor="#c2410c" />
            </linearGradient>
          </defs>
          {/* Die-cut glossy rounded triangle enamel pin (inspired by Qoder 365 sticker) */}
          <path
            d="M71 21 C76 12, 84 12, 89 21 L143 119 C148 128, 143 136, 133 136 L27 136 C17 136, 12 128, 17 119 Z"
            fill={`url(#${gradId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path
            d="M74 30 C78 23, 82 23, 86 30 L132 115 C136 122, 132 128, 124 128 L36 128 C28 128, 24 122, 28 115 Z"
            fill="none"
            stroke="#fff7ed"
            strokeOpacity="0.65"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          {/* Flame icon */}
          <path
            d="M80 48 C86 58, 93 64, 92 74 C91 81, 86 85, 80 85 C74 85, 69 81, 68 74 C67 66, 73 61, 75 56 C76 60, 79 62, 80 48 Z"
            fill="#fffbeb"
          />
          <text
            x="80"
            y="113"
            textAnchor="middle"
            fill="#431407"
            fontSize="26"
            fontWeight="900"
            letterSpacing="-0.5"
            fontFamily="ui-monospace, monospace"
          >
            {badge.centerLabel ?? "3D"}
          </text>
          <text
            x="80"
            y="124"
            textAnchor="middle"
            fill="#7c2d12"
            fontSize="7.5"
            fontWeight="800"
            letterSpacing="1.6"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            STREAK
          </text>
        </g>
      )}

      {badge.shape === "hex-crest" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <linearGradient id={gradId} x1="15%" y1="5%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#99f6e4" />
              <stop offset="45%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#0f766e" />
            </linearGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f0fdfa" />
              <stop offset="100%" stopColor="#115e59" />
            </linearGradient>
          </defs>
          <polygon
            points="80,12 139,46 139,114 80,148 21,114 21,46"
            fill={`url(#${gradId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <polygon
            points="80,23 129,51 129,109 80,137 31,109 31,51"
            fill="none"
            stroke="#ccfbf1"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          {/* Lightning bolt */}
          <path
            d="M85 40 L63 80 H78 L73 108 L99 66 H83 Z"
            fill="#f0fdfa"
            fillOpacity="0.92"
          />
          <rect x="46" y="103" width="68" height="22" rx="11" fill="#042f2e" fillOpacity="0.72" />
          <text
            x="80"
            y="118"
            textAnchor="middle"
            fill="#99f6e4"
            fontSize="12.5"
            fontWeight="900"
            fontFamily="ui-monospace, monospace"
          >
            {badge.centerLabel ?? "AC"}
          </text>
          <polygon points="80,12 139,46 139,114 80,148 21,114 21,46" fill={`url(#${shineId})`} />
        </g>
      )}

      {badge.shape === "octagon-seal" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <linearGradient id={gradId} x1="15%" y1="10%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#ddd6fe" />
              <stop offset="48%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#4c1d95" />
            </linearGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f5f3ff" />
              <stop offset="100%" stopColor="#3b0764" />
            </linearGradient>
          </defs>
          <polygon
            points="54,14 106,14 146,54 146,106 106,146 54,146 14,106 14,54"
            fill={`url(#${gradId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <circle cx="80" cy="80" r="46" fill="#2e1065" fillOpacity="0.35" stroke="#ede9fe" strokeWidth="1.5" />
          <text
            x="80"
            y="78"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="26"
            fontWeight="900"
            fontFamily="ui-monospace, monospace"
          >
            {badge.centerLabel ?? "100%"}
          </text>
          <text
            x="80"
            y="98"
            textAnchor="middle"
            fill="#ddd6fe"
            fontSize="8.5"
            fontWeight="800"
            letterSpacing="1.6"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            SHEET 100%
          </text>
          <polygon
            points="54,14 106,14 146,54 146,106 106,146 54,146 14,106 14,54"
            fill={`url(#${shineId})`}
          />
        </g>
      )}

      {badge.shape === "shield-crest" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <linearGradient id={gradId} x1="15%" y1="5%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#c7d2fe" />
              <stop offset="48%" stopColor="#4f46e5" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </linearGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#eef2ff" />
              <stop offset="100%" stopColor="#312e81" />
            </linearGradient>
          </defs>
          <path
            d="M80 14 L136 34 V78 C136 114, 110 135, 80 148 C50 135, 24 114, 24 78 V34 Z"
            fill={`url(#${gradId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path
            d="M80 26 L124 42 V77 C124 106, 103 124, 80 135 C57 124, 36 106, 36 77 V42 Z"
            fill="none"
            stroke="#e0e7ff"
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
          <path
            d="M64 78 L75 90 L98 63"
            stroke="#ffffff"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="80"
            y="118"
            textAnchor="middle"
            fill="#e0e7ff"
            fontSize="11"
            fontWeight="800"
            letterSpacing="1.2"
            fontFamily="ui-monospace, monospace"
          >
            IRON LAB
          </text>
          <path
            d="M80 14 L136 34 V78 C136 114, 110 135, 80 148 C50 135, 24 114, 24 78 V34 Z"
            fill={`url(#${shineId})`}
          />
        </g>
      )}

      {badge.shape === "diamond-prism" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <linearGradient id={gradId} x1="15%" y1="10%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="48%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f0f9ff" />
              <stop offset="100%" stopColor="#0c4a6e" />
            </linearGradient>
          </defs>
          <polygon
            points="80,10 146,80 80,150 14,80"
            fill={`url(#${gradId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <polygon
            points="80,26 130,80 80,134 30,80"
            fill="none"
            stroke="#e0f2fe"
            strokeOpacity="0.6"
            strokeWidth="1.5"
          />
          {/* 4-point sparkle star */}
          <path
            d="M80 46 L86 70 L110 76 L86 82 L80 106 L74 82 L50 76 L74 70 Z"
            fill="#ffffff"
          />
          <text
            x="80"
            y="124"
            textAnchor="middle"
            fill="#f0f9ff"
            fontSize="10"
            fontWeight="900"
            letterSpacing="1.4"
            fontFamily="ui-monospace, monospace"
          >
            PUZZLE
          </text>
          <polygon points="80,10 146,80 80,150 14,80" fill={`url(#${shineId})`} />
        </g>
      )}

      {badge.shape === "night-coin" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <radialGradient id={gradId} cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="55%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#020617" />
            </radialGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="50%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
          <circle cx="80" cy="80" r="70" fill={`url(#${gradId})`} stroke={`url(#${rimId})`} strokeWidth="4.5" />
          <text
            fill="#cbd5e1"
            fontSize="8.8"
            fontWeight="800"
            letterSpacing="1.8"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            <textPath href={`#${outerRingId}`} startOffset="0%">
              {badge.ringText}
            </textPath>
          </text>
          <circle cx="80" cy="80" r="36" fill="#1e293b" stroke="#94a3b8" strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Crescent moon + stars */}
          <path
            d="M88 60 C75 61, 67 71, 69 83 C71 94, 81 101, 92 99 C80 104, 65 98, 61 85 C57 71, 66 57, 81 56 C84 56, 86 58, 88 60 Z"
            fill="#fef08a"
          />
          <circle cx="93" cy="68" r="2.6" fill="#e0f2fe" />
          <circle cx="99" cy="79" r="1.8" fill="#bae6fd" />
          <circle cx="86" cy="76" r="1.6" fill="#fef9c3" />
          <circle cx="80" cy="80" r="70" fill={`url(#${shineId})`} />
        </g>
      )}

      {badge.shape === "duel-crest" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <radialGradient id={gradId} cx="35%" cy="25%" r="75%">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="48%" stopColor="#be123c" />
              <stop offset="100%" stopColor="#4c0519" />
            </radialGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffe4e6" />
              <stop offset="45%" stopColor="#fda4af" />
              <stop offset="100%" stopColor="#9f1239" />
            </linearGradient>
          </defs>
          <circle cx="80" cy="80" r="70" fill={`url(#${gradId})`} stroke={`url(#${rimId})`} strokeWidth="4.5" />
          <circle cx="80" cy="80" r="62" stroke="#fecdd3" strokeOpacity="0.4" strokeWidth="1" />
          <text
            fill="#ffe4e6"
            fontSize="8.8"
            fontWeight="800"
            letterSpacing="1.6"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            <textPath href={`#${outerRingId}`} startOffset="0%">
              {badge.ringText}
            </textPath>
          </text>
          <circle cx="80" cy="80" r="38" fill="#2a0814" stroke="#fda4af" strokeOpacity="0.6" strokeWidth="1.5" />
          {/* Crossed Swords Emblem */}
          <g stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="60" y1="60" x2="96" y2="96" />
            <line x1="100" y1="60" x2="64" y2="96" />
          </g>
          {/* Sword guards & pommels in gold */}
          <g stroke="#fcd34d" strokeWidth="3.2" strokeLinecap="round">
            <line x1="62" y1="88" x2="72" y2="98" />
            <line x1="98" y1="88" x2="88" y2="98" />
          </g>
          <circle cx="80" cy="56" r="3" fill="#fef08a" />
          <text
            x="80"
            y="108"
            textAnchor="middle"
            fill="#ffe4e6"
            fontSize="11"
            fontWeight="900"
            letterSpacing="1"
            fontFamily="ui-monospace, monospace"
          >
            {badge.centerLabel ?? "1W"}
          </text>
          <circle cx="80" cy="80" r="70" fill={`url(#${shineId})`} />
        </g>
      )}

      {badge.shape === "duel-champion" && (
        <g filter={`url(#${shadowId})`}>
          <defs>
            <radialGradient id={gradId} cx="35%" cy="22%" r="76%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="42%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#451a03" />
            </radialGradient>
            <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>
          <polygon
            points="80,8 101,18 124,18 136,38 152,55 148,80 152,105 136,122 124,142 101,142 80,152 59,142 36,142 24,122 8,105 12,80 8,55 24,38 36,18 59,18"
            fill={`url(#${gradId})`}
            stroke={`url(#${rimId})`}
            strokeWidth="3.5"
          />
          <circle cx="80" cy="80" r="52" fill="#0c1e35" stroke="#fcd34d" strokeWidth="2.5" />
          <circle cx="80" cy="80" r="46" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1" />
          {/* Crown above crossed swords */}
          <path
            d="M67 54 L71 44 L80 50 L89 44 L93 54 Z"
            fill="#fde047"
            stroke="#fffbeb"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Crossed Swords in platinum + cyan edge */}
          <g stroke="#e0f2fe" strokeWidth="4.2" strokeLinecap="round">
            <line x1="60" y1="62" x2="98" y2="98" />
            <line x1="100" y1="62" x2="62" y2="98" />
          </g>
          <g stroke="#fbbf24" strokeWidth="3.4" strokeLinecap="round">
            <line x1="62" y1="90" x2="72" y2="100" />
            <line x1="98" y1="90" x2="88" y2="100" />
          </g>
          <text
            x="80"
            y="114"
            textAnchor="middle"
            fill="#fef08a"
            fontSize="12"
            fontWeight="900"
            letterSpacing="1.2"
            fontFamily="ui-monospace, monospace"
          >
            {badge.centerLabel ?? "5W"}
          </text>
          <circle cx="80" cy="80" r="68" fill={`url(#${shineId})`} />
        </g>
      )}
    </svg>
  );
}

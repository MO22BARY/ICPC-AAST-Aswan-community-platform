// src/components/champions/ChampionsTrophy.tsx
// Our own cup: a silver bowl whose two handles are the curly braces of a code block.
import React, { useId } from "react";

export function ChampionsTrophy({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 240 280" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}s`} x1="70" y1="0" x2="170" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6b7fa8" />
          <stop offset="0.2" stopColor="#f4f8ff" />
          <stop offset="0.42" stopColor="#a9badb" />
          <stop offset="0.6" stopColor="#ffffff" />
          <stop offset="0.82" stopColor="#7f93bd" />
          <stop offset="1" stopColor="#3d4d78" />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="20" y1="30" x2="220" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="0.3" stopColor="#f8fafc" />
          <stop offset="0.55" stopColor="#c4b5fd" />
          <stop offset="0.78" stopColor="#f9a8d4" />
          <stop offset="1" stopColor="#fcd34d" />
        </linearGradient>
      </defs>
      {/* Handles */}
      <g stroke={`url(#${id}p)`} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M66 36C42 36 40 46 40 62V76C40 90 34 96 20 98C34 100 40 106 40 120V130C40 150 54 160 84 164" />
        <path d="M174 36C198 36 200 46 200 62V76C200 90 206 96 220 98C206 100 200 106 200 120V130C200 150 186 160 156 164" />
      </g>
      {/* Bowl, stem, foot */}
      <path
        d="M64 24H176C176 92 172 150 136 184C130 190 129 200 131 212H109C111 200 110 190 104 184C68 150 64 92 64 24Z"
        fill={`url(#${id}s)`}
      />
      <ellipse cx="120" cy="24" rx="56" ry="9" fill="#dfe8fb" />
      <ellipse cx="120" cy="25" rx="48" ry="5.5" fill="#42527c" />
      <path d="M100 212H140L148 228H92Z" fill={`url(#${id}s)`} />
      <path d="M84 228H156L164 256H76Z" fill="#101a45" stroke={`url(#${id}p)`} strokeWidth="2.5" />
      <path
        d="M120 70L128.8 92.900L153.300 94.200L134.300 109.600L140.600 133.300L120 120L99.400 133.300L105.700 109.600L86.700 94.200L111.200 92.900Z"
        fill="#16225a"
        stroke={`url(#${id}p)`}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

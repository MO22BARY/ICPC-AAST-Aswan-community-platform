// src/components/common/AswanEmblem.tsx
import React from "react";

interface AswanEmblemProps {
  className?: string;
  size?: number | string;
}

export function AswanEmblem({ className = "", size = 48 }: AswanEmblemProps) {
  const dimension = typeof size === "number" ? `${size}px` : size;

  return (
    <svg
      viewBox="0 0 500 500"
      width={dimension}
      height={dimension}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-label="ICPC AASTMT Aswan Community Emblem"
    >
      <defs>
        {/* Background Radial Glow */}
        <radialGradient id="bgGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#141c2b" />
          <stop offset="100%" stopColor="#05070c" />
        </radialGradient>

        {/* Golden Temple Shading */}
        <linearGradient id="goldBeam" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#b47820" />
          <stop offset="15%" stopColor="#dfa745" />
          <stop offset="50%" stopColor="#f8d374" />
          <stop offset="85%" stopColor="#dfa745" />
          <stop offset="100%" stopColor="#a36b18" />
        </linearGradient>

        <linearGradient id="goldBeamH" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fae08f" />
          <stop offset="35%" stopColor="#dfa745" />
          <stop offset="100%" stopColor="#9a6515" />
        </linearGradient>

        {/* Water Wave Gradients */}
        <linearGradient id="waveCyan" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="50%" stopColor="#00e5ff" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>

        <linearGradient id="waveCyanLight" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="60%" stopColor="#e0f2fe" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>

        {/* Boat Wood Gradient */}
        <linearGradient id="boatWood" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#9a6332" />
          <stop offset="50%" stopColor="#6e421d" />
          <stop offset="100%" stopColor="#45270f" />
        </linearGradient>

        {/* Text Tricolor Gradient for ASWAN COMMUNITY */}
        <linearGradient id="flagTextGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="28%" stopColor="#f87171" />
          <stop offset="42%" stopColor="#f8fafc" />
          <stop offset="58%" stopColor="#f8fafc" />
          <stop offset="72%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#16a34a" />
        </linearGradient>

        {/* AASTMT Metallic Gradient */}
        <linearGradient id="metallicText" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>

        {/* Soft Drop Shadows */}
        <filter id="glowShadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#000000" floodOpacity="0.8" />
        </filter>
      </defs>

      {/* Rounded Dark Canvas Frame */}
      <rect width="500" height="500" rx="40" fill="url(#bgGlow)" />
      <rect width="496" height="496" x="2" y="2" rx="38" stroke="#f59e0b" strokeWidth="2.5" strokeOpacity="0.35" />

      {/* ========================================================
       * 1. ANCIENT EGYPTIAN TEMPLE PORTAL / PYLON (Golden Isis Temple)
       * ======================================================== */}
      <g filter="url(#glowShadow)">
        {/* Left Column Base */}
        <path d="M 90 355 L 142 355 L 138 340 L 94 340 Z" fill="url(#goldBeam)" />
        {/* Left Column Shaft */}
        <path d="M 95 340 L 137 340 L 133 195 L 99 195 Z" fill="url(#goldBeam)" />
        {/* Left Column Capital (Egyptian Lotus/Palm Flared) */}
        <path d="M 92 195 L 140 195 L 148 175 L 84 175 Z" fill="url(#goldBeamH)" />

        {/* Right Column Base */}
        <path d="M 358 355 L 410 355 L 406 340 L 362 340 Z" fill="url(#goldBeam)" />
        {/* Right Column Shaft */}
        <path d="M 363 340 L 405 340 L 401 195 L 367 195 Z" fill="url(#goldBeam)" />
        {/* Right Column Capital */}
        <path d="M 360 195 L 408 195 L 416 175 L 352 175 Z" fill="url(#goldBeamH)" />

        {/* Horizontal Cornice / Lintel Beam */}
        {/* Main Architrave */}
        <rect x="65" y="142" width="370" height="33" rx="3" fill="url(#goldBeamH)" />
        {/* Upper Stepped Cornice (Egyptian Cavetto style) */}
        <path d="M 75 142 L 425 142 L 445 125 L 55 125 Z" fill="url(#goldBeam)" />
        <rect x="70" y="121" width="360" height="4.5" fill="#fde68a" />

        {/* Three Historic Triangles on Left Lintel (Green, Red, Black) */}
        <g transform="translate(85, 137)">
          {/* Green Triangle */}
          <polygon points="0,22 16,0 32,22" fill="#15803d" stroke="#000" strokeWidth="1.2" />
          {/* Red Triangle */}
          <polygon points="26,0 42,22 58,0" fill="#dc2626" stroke="#000" strokeWidth="1.2" />
          {/* Black Triangle */}
          <polygon points="52,22 68,0 84,22" fill="#18181b" stroke="#000" strokeWidth="1.2" />
        </g>
      </g>

      {/* ========================================================
       * 2. NILE FELUCCA BOAT & PALESTINIAN FLAG SAIL
       * ======================================================== */}
      {/* Felucca Mast */}
      <line x1="245" y1="48" x2="210" y2="310" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
      <line x1="247" y1="48" x2="160" y2="312" stroke="#522509" strokeWidth="3" />

      {/* Main Triangular Sail (Palestinian Flag) */}
      <g filter="url(#glowShadow)">
        {/* Sail Outline Clip */}
        <clipPath id="sailClip">
          <polygon points="245,55 358,300 178,325" />
        </clipPath>

        <g clipPath="url(#sailClip)">
          {/* Sail Background Canvas */}
          <rect x="150" y="45" width="230" height="290" fill="#ffffff" />

          {/* Top Horizontal Stripe (Black) */}
          <path d="M 150 45 L 380 45 L 380 200 L 150 175 Z" fill="#0f172a" />

          {/* Middle Horizontal Stripe (White - natural canvas) */}
          <path d="M 150 175 L 380 200 L 380 255 L 150 240 Z" fill="#f8fafc" />

          {/* Bottom Horizontal Stripe (Green) */}
          <path d="M 150 240 L 380 255 L 380 340 L 150 340 Z" fill="#16a34a" />

          {/* Left Red Chevron / Triangle (Palestinian Flag Triangle) */}
          <polygon points="170,325 245,55 255,200" fill="#e11d48" />
        </g>

        {/* Sail Rim & Shadow Lines for dynamic wind effect */}
        <polygon
          points="245,55 358,300 178,325"
          fill="none"
          stroke="#000000"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Subtle Wind Curvature crease */}
        <path d="M 245 55 Q 275 200 270 305" stroke="rgba(255,255,255,0.4)" strokeWidth="2.5" fill="none" />
      </g>

      {/* Curved Wooden Felucca Hull */}
      <g filter="url(#glowShadow)">
        <path
          d="M 115 285 C 135 320 200 365 340 345 C 385 338 375 325 380 320 C 340 332 210 328 140 288 Z"
          fill="url(#boatWood)"
          stroke="#271506"
          strokeWidth="2.5"
        />
        {/* Inner Hull Rim */}
        <path
          d="M 140 288 C 210 328 340 332 380 320 L 370 316 C 330 326 210 322 145 285 Z"
          fill="#c28e40"
          opacity="0.8"
        />
      </g>

      {/* ========================================================
       * 3. VIBRANT CYAN NILE RIVER WATER WAVES
       * ======================================================== */}
      <g filter="url(#glowShadow)">
        {/* Back Wave */}
        <path
          d="M 120 365 C 180 340 240 380 310 355 C 360 338 395 350 415 340 C 385 365 330 375 280 365 C 210 350 160 385 120 365 Z"
          fill="#0284c7"
          opacity="0.85"
        />

        {/* Main Flowing Wave Swooshes */}
        <path
          d="M 115 358 C 170 335 220 375 290 355 C 350 338 385 362 405 348 C 380 375 325 385 270 370 C 200 352 155 382 115 358 Z"
          fill="url(#waveCyan)"
        />

        {/* Sharp Stylized Wave Crests */}
        <path
          d="M 140 360 Q 210 395 280 365 Q 350 335 390 355 Q 330 385 250 375 Q 180 368 140 360 Z"
          fill="url(#waveCyanLight)"
        />

        {/* Secondary Foam Curve */}
        <path
          d="M 160 375 C 220 395 280 375 350 370 C 300 388 230 398 160 375 Z"
          fill="#e0f2fe"
          opacity="0.9"
        />
      </g>

      {/* ========================================================
       * 4. COMMUNITY TITLE & MOTTO TEXT
       * ======================================================== */}
      {/* Top Text Line: ICPC AASTMT */}
      <g fontFamily="system-ui, -apple-system, sans-serif" fontWeight="900" textAnchor="middle">
        {/* I (Red) */}
        <text x="145" y="425" fontSize="42" fill="#ef4444" letterSpacing="0">I</text>
        {/* C (Red-Orange) */}
        <text x="175" y="425" fontSize="42" fill="#f97316" letterSpacing="0">C</text>
        {/* P (Emerald Green) */}
        <text x="210" y="425" fontSize="42" fill="#22c55e" letterSpacing="0">P</text>
        {/* C (Emerald Green) */}
        <text x="245" y="425" fontSize="42" fill="#16a34a" letterSpacing="0">C</text>

        {/* AASTMT (Silver / Metallic) */}
        <text x="325" y="425" fontSize="42" fill="url(#metallicText)" letterSpacing="2">
          AASTMT
        </text>
      </g>

      {/* Bottom Text Line: ASWAN COMMUNITY */}
      <text
        x="250"
        y="465"
        fontSize="25"
        fontWeight="800"
        fontFamily="system-ui, -apple-system, sans-serif"
        textAnchor="middle"
        letterSpacing="4"
        fill="url(#flagTextGradient)"
        filter="url(#glowShadow)"
      >
        ASWAN COMMUNITY
      </text>
    </svg>
  );
}

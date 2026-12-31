// src/components/camp/CampSeal.tsx
// The ink stamp on a camp pass and on a reviewed request. The ink says the answer before the word does.
"use client";

import { useId, type CSSProperties } from "react";
import { COMMUNITY } from "@/config/community";
import { cn } from "@/lib/utils";

export type SealInk = "yes" | "no" | "sent";

const INK: Record<SealInk, string> = { yes: "text-camp-yes", no: "text-camp-no", sent: "text-camp-main" };
const TICK = "M-6.5 0.5 L-2 5 L7 -5";
const MARK: Record<SealInk, string> = { yes: TICK, no: "M-5 -5 L5 5 M5 -5 L-5 5", sent: TICK };

/** The season's name runs over the band and again under it, small enough to clear its ends. */
const RIM_NAME = COMMUNITY.season.fullName.toUpperCase();
const RIM_SIZE = Math.min(7.4, 74 / (RIM_NAME.length * 0.68));
const OVER = "M-33 0 A33 33 0 0 1 33 0";
const UNDER = "M-38.3 0 A38.3 38.3 0 0 0 38.3 0";

/** Ink thrown out by the press: direction in degrees, how far it lands, how big it is, and its tail. */
const DROPS = [
  [-171, 59, 2.6, 12], [-158, 69, 1.2, 0], [-146, 54, 3.8, 9], [-133, 66, 1.5, 6], [-112, 53, 1.7, 0],
  [-84, 54, 1.3, 0], [-62, 56, 2.2, 10], [-49, 54, 4.2, 10], [-41, 70, 1.8, 11], [-30, 60, 1, 0],
  [-11, 66, 1.5, 0], [17, 61, 2.4, 11], [29, 54, 3.4, 8], [38, 68, 1.3, 7], [58, 55, 1.4, 0],
  [101, 53, 1.8, 0], [124, 55, 3.2, 10], [136, 67, 1.6, 9], [148, 57, 1.1, 0], [163, 61, 1.9, 8],
] as const;

/** A round drop, with the tail it drew on its way out. */
const drop = (far: number, r: number, tail: number) =>
  `M${far - r - tail} 0 Q${far - r} ${-r * 0.5} ${far} ${-r} A${r} ${r} 0 1 1 ${far} ${r} Q${far - r} ${r * 0.5} ${far - r - tail} 0Z`;

/** `fresh` presses it down in front of the viewer, once, and the ink splashes from under it. */
export function CampSeal({
  children,
  ink,
  fresh,
  className,
}: {
  children: string;
  ink: SealInk;
  fresh?: boolean;
  className?: string;
}) {
  const id = useId();
  const worn = `${id}-worn`;
  const rim = `${id}-rim`;
  return (
    <svg
      viewBox="-72 -56 144 112"
      role="img"
      aria-label={children}
      className={cn("w-[128px] shrink-0 select-none overflow-visible", INK[ink], className)}
    >
      <defs>
        {/* A stamp never prints whole: the edge is uneven, and specks of paper show through. */}
        <filter id={worn} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4" result="edge" />
          <feDisplacementMap in="SourceGraphic" in2="edge" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="ink" />
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="11" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -14 10.3" result="holes" />
          <feComposite in="ink" in2="holes" operator="in" />
        </filter>
        <path id={`${rim}-over`} d={OVER} />
        <path id={`${rim}-under`} d={UNDER} />
      </defs>

      <g fill="currentColor" aria-hidden="true">
        {DROPS.map(([turn, far, r, tail], i) => (
          <g key={turn} transform={`rotate(${turn})`}>
            <path
              d={drop(far, r, tail)}
              className={cn(fresh && "camp-splash")}
              style={fresh ? ({ animationDelay: `${470 + (i % 5) * 18}ms` } as CSSProperties) : undefined}
            />
          </g>
        ))}
      </g>

      <g className={cn("camp-print", fresh && "camp-press")} aria-hidden="true">
        <g filter={`url(#${worn})`}>
          <g fill="none" stroke="currentColor">
            <circle r="47" strokeWidth="4" />
            <circle r="42" strokeWidth="1" />
            <circle r="29" strokeWidth="1.4" />
          </g>
          <text className="font-sans font-extrabold" fontSize={RIM_SIZE} textAnchor="middle" fill="currentColor">
            <textPath href={`#${rim}-over`} startOffset="50%">
              {RIM_NAME}
            </textPath>
            <textPath href={`#${rim}-under`} startOffset="50%">
              {RIM_NAME}
            </textPath>
          </text>
          <path
            d={MARK[ink]}
            transform="translate(0 -20.5) scale(0.62)"
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M-9 24 L-3 17 L0 20 L4 15.5 L10 24Z" fill="currentColor" />
          <path d="M-61 -12.5 H61 L56.5 0 L61 12.5 H-61 L-56.5 0Z" fill="currentColor" />
          <text
            y="5.6"
            textAnchor="middle"
            fontSize="16.5"
            letterSpacing="0.6"
            className="fill-camp-face font-mono font-extrabold uppercase"
          >
            {children}
          </text>
        </g>
      </g>
    </svg>
  );
}

// src/components/champions/FlyingBall.tsx
// The ball that was taken: it leaves its bowl, comes to centre stage and twists open.
"use client";

import React, { useId, useLayoutEffect, useRef } from "react";

export const FLY_MS = 1_000;
/** From leaving the bowl until the halves are apart and the name can appear. */
export const FLY_AND_OPEN_MS = 1_950;

function Half({ side, id }: { side: "top" | "bottom"; id: string }) {
  const top = side === "top";
  return (
    <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}${side}`} cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#cdf5dd" />
          <stop offset="1" stopColor="#2f8a58" />
        </radialGradient>
        <clipPath id={`${id}${side}c`}>
          <rect x="-5" y={top ? -5 : 60} width="130" height="65" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}${side}c)`}>
        <circle cx="60" cy="60" r="58" fill={`url(#${id}${side})`} />
        {/* A root and its two children */}
        <path d="M36 80L60 38L84 80" stroke="#0b3a22" strokeWidth="6" fill="none" />
        <g fill="#0b3a22">
          <circle cx="60" cy="38" r="11" />
          <circle cx="36" cy="80" r="9" />
          <circle cx="84" cy="80" r="9" />
        </g>
      </g>
      <path d="M2 60H118" stroke="#fcd34d" strokeWidth="3.5" />
    </svg>
  );
}

export function FlyingBall({ bowl }: { bowl: () => Element | null }) {
  const id = useId().replace(/:/g, "");
  const ball = useRef<HTMLDivElement>(null);
  const topHalf = useRef<HTMLDivElement>(null);
  const bottomHalf = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ball.current;
    const from = bowl()?.getBoundingClientRect();
    if (!el || !from) return;
    const to = el.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height * 0.3 - (to.top + to.height / 2);
    const small = (from.width * 0.135) / to.width;
    const runs = [
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${small}) rotate(0deg)`, easing: "ease-out" },
          { transform: `translate(${dx * 0.8}px, ${dy - 70}px) scale(${small * 1.6}) rotate(120deg)`, offset: 0.35, easing: "ease-in-out" },
          { transform: "translate(0, 0) scale(1.08) rotate(700deg)", offset: 0.9, easing: "ease-out" },
          { transform: "translate(0, 0) scale(1) rotate(720deg)" },
        ],
        { duration: FLY_MS, fill: "both" }
      ),
      // The twist that breaks the seal.
      topHalf.current?.animate(
        [
          { transform: "translateY(0) rotate(0deg)", opacity: 1 },
          { transform: "translateY(0) rotate(-14deg)", opacity: 1, offset: 0.3 },
          { transform: "translateY(0) rotate(10deg)", opacity: 1, offset: 0.5 },
          { transform: "translateY(-90%) rotate(-32deg)", opacity: 0 },
        ],
        { duration: 1_000, delay: FLY_MS, fill: "both", easing: "ease-in-out" }
      ),
      bottomHalf.current?.animate(
        [
          { transform: "translateY(0) rotate(0deg)", opacity: 1 },
          { transform: "translateY(0) rotate(14deg)", opacity: 1, offset: 0.3 },
          { transform: "translateY(0) rotate(-10deg)", opacity: 1, offset: 0.5 },
          { transform: "translateY(90%) rotate(28deg)", opacity: 0 },
        ],
        { duration: 1_000, delay: FLY_MS, fill: "both", easing: "ease-in-out" }
      ),
      flash.current?.animate(
        [
          { transform: "scale(0.2)", opacity: 0 },
          { transform: "scale(1)", opacity: 1, offset: 0.5 },
          { transform: "scale(1.9)", opacity: 0 },
        ],
        { duration: 800, delay: FLY_MS + 450, fill: "both", easing: "ease-out" }
      ),
    ];
    return () => runs.forEach((run) => run?.cancel());
    // One flight per mount: the stage mounts a new ball for every draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative z-10 h-32 w-32 sm:h-44 sm:w-44" aria-hidden="true">
      <div
        ref={flash}
        className="absolute -inset-24 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.95)_0%,rgba(120,255,180,0.5)_30%,transparent_68%)] opacity-0"
      />
      <div ref={ball} className="absolute inset-0 drop-shadow-[0_0_35px_rgba(110,255,170,0.6)]">
        <div ref={topHalf} className="absolute inset-0">
          <Half side="top" id={id} />
        </div>
        <div ref={bottomHalf} className="absolute inset-0">
          <Half side="bottom" id={id} />
        </div>
      </div>
    </div>
  );
}

// src/components/champions/ChampionsCelebration.tsx
// The lift: the stage goes dark, the cup rises into the light, and the name lands at the
// root of the tree, on the theme's last great entry, under a fall of green and gold.
"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { playTheme, stopTheme } from "@/lib/champions-intro";
import { cn } from "@/lib/utils";
import { RootTree } from "./RootTree";
import { ChampionsTrophy } from "./ChampionsTrophy";
import { primaryButton } from "./ChampionsRegistration";
import { FINALE_AT } from "./intro-scene";

/** The cup starts to rise this long before the theme's finale. */
const RISE_S = 1.9;
const COLOURS = ["#f7fff9", "#b9f6cf", "#4ade80", "#fcd34d", "#fbbf24", "#22c55e"];

interface Paper {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  turn: number;
  size: number;
  colour: string;
}

/** Two cannons at the sides, then a slow fall from above. */
function confetti(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => undefined;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  let w = 0;
  let h = 0;
  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  const most = Math.min(260, Math.round(w / 4.5));
  const piece = (x: number, y: number, vx: number, vy: number): Paper => ({
    x,
    y,
    vx,
    vy,
    spin: 2 + Math.random() * 7,
    turn: Math.random() * 6.3,
    size: 5 + Math.random() * 6,
    colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
  });
  const papers: Paper[] = Array.from({ length: most }, (_, i) => {
    const left = i % 2 === 0;
    const power = Math.min(w, 1100) * (0.35 + Math.random() * 0.75);
    return piece(left ? -10 : w + 10, h * 0.78, left ? power : -power, -h * (0.7 + Math.random() * 0.75));
  });

  let frame = 0;
  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < papers.length; i++) {
      const p = papers[i];
      // Paper: thrown hard, stopped by the air, then fluttering down.
      p.vx *= 1 - 1.6 * dt;
      p.vy = p.vy * (1 - 1.6 * dt) + 330 * dt;
      p.turn += p.spin * dt;
      p.x += (p.vx + Math.sin(p.turn) * 26) * dt;
      p.y += p.vy * dt;
      if (p.y > h + 20) papers[i] = piece(Math.random() * w, -20, 0, 60);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.turn * 0.6);
      ctx.scale(1, Math.cos(p.turn));
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      ctx.restore();
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
  };
}

export function ChampionsCelebration({
  name,
  title,
  isMe,
  isTeam,
  onDone,
}: {
  name: string;
  title: string;
  isMe: boolean;
  isTeam: boolean;
  onDone: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [act, setAct] = useState<"dark" | "rising" | "lifted">("dark");
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setAct("lifted");
      return;
    }
    // Without a click first the browser may refuse the sound; the show goes on.
    playTheme(FINALE_AT - RISE_S - 0.5).catch(() => undefined);
    const timers = [
      window.setTimeout(() => setAct("rising"), 500),
      window.setTimeout(() => setAct("lifted"), 500 + RISE_S * 1000),
    ];
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      stopTheme();
    };
  }, []);

  useEffect(() => {
    if (act !== "lifted" || !canvas.current) return;
    close.current?.focus({ preventScroll: true });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return confetti(canvas.current);
  }, [act]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") done.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const up = act !== "dark";
  const lifted = act === "lifted";
  return createPortal(
    <section
      aria-label="Champion"
      className="fixed inset-0 z-[210] flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_42%,#17492f_0%,#0a2015_40%,#030705_82%)] px-6 text-center font-sans text-white"
    >
      <RootTree
        className={cn("transition-opacity [transition-duration:1500ms]", lifted ? "opacity-100" : "opacity-40")}
      />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#030705] via-[#030705]/75 to-transparent" />

      {/* Rays turning behind the cup */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute left-1/2 top-[36%] h-[180vmax] w-[180vmax] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-1000",
          lifted ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="h-full w-full bg-[repeating-conic-gradient(rgba(255,220,130,0.12)_0deg_7deg,transparent_7deg_20deg)] [mask-image:radial-gradient(circle,black_0%,transparent_58%)] motion-safe:animate-[spin_70s_linear_infinite]" />
      </div>
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full" />

      {/* The champion's name stands where the root is, above the cup. */}
      <p
        className={cn(
          "relative mb-5 max-w-full break-words text-4xl font-black leading-[1.05] drop-shadow-[0_4px_30px_rgba(3,7,5,0.9)] transition-all duration-700 ease-out sm:text-7xl",
          lifted ? "translate-y-0 scale-100 opacity-100" : "translate-y-6 scale-125 opacity-0"
        )}
      >
        <bdi>{name}</bdi>
      </p>
      <ChampionsTrophy
        className={cn(
          "relative h-[40vh] max-h-[400px] ease-out",
          act === "dark" && "translate-y-[70vh] scale-75 brightness-50",
          up && "translate-y-0 transition-all [transition-duration:1900ms]",
          up && !lifted && "scale-90 brightness-75",
          lifted && "scale-100 brightness-110 drop-shadow-[0_0_60px_rgba(255,210,90,0.7)] ![transition-duration:500ms]"
        )}
      />
      <div
        className={cn(
          "relative mt-5 transition-all duration-700 ease-out",
          lifted ? "translate-y-0 scale-100 opacity-100" : "translate-y-6 scale-125 opacity-0"
        )}
      >
        <p className="text-xl font-bold text-amber-200 sm:text-3xl">
          {isMe ? `You are the champion${isTeam ? "s" : ""}` : isTeam ? "Champions" : "Champion"}
        </p>
        <p className="mt-1 text-sm text-emerald-100 sm:text-lg">{title}</p>
      </div>
      <Button ref={close} onClick={onDone} className={cn("relative z-20 mt-8", primaryButton)}>
        {lifted ? "Continue" : "Skip"}
      </Button>
    </section>,
    document.body
  );
}

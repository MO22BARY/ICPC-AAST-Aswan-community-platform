// src/components/champions/ChampionsIntro.tsx
"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { playAnthem, stopAnthem } from "@/lib/champions-intro";
import { ChampionsStadium } from "./ChampionsStadium";
import { ChampionsTrophy } from "./ChampionsTrophy";
import { CHOIR_AT, drawIntro } from "./intro-scene";
import { COMMUNITY } from "@/config/community";

const END_AT = 8.7;
const FADE_MS = 700;

interface ChampionsIntroProps {
  /** True when the browser needs a click before it will allow sound. */
  gate: boolean;
  soundOn: boolean;
  onSoundChange: (on: boolean) => void;
  onNeedsClick: () => void;
  onEnter: () => void;
  onDone: () => void;
}

const controlClass =
  "h-9 rounded-full bg-white/10 px-4 text-xs font-semibold text-white ring-1 ring-white/25 hover:bg-white/20 hover:text-white";

export function ChampionsIntro({
  gate,
  soundOn,
  onSoundChange,
  onNeedsClick,
  onEnter,
  onDone,
}: ChampionsIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const [revealed, setRevealed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const leave = useCallback(() => setLeaving(true), []);

  // The parent's callbacks change every render; the show must not restart with them.
  const callbacks = useRef({ onNeedsClick, onDone });
  callbacks.current = { onNeedsClick, onDone };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let startedAt: number | null = null;
    let cancelled = false;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (startedAt === null) drawIntro(ctx, window.innerWidth, window.innerHeight, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const tick = (now: number) => {
      const t = (now - (startedAt ?? now)) / 1000;
      drawIntro(ctx, window.innerWidth, window.innerHeight, t);
      if (t >= CHOIR_AT) setRevealed(true);
      if (t >= END_AT) setLeaving(true);
      if (t < END_AT + FADE_MS / 1000) frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (cancelled || startedAt !== null) return;
      startedAt = performance.now();
      frame = requestAnimationFrame(tick);
    };

    let slowNetwork: number | undefined;
    if (!gate) {
      playAnthem().then(start, (err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          callbacks.current.onNeedsClick();
        } else {
          start(); // No sound file is no reason to lose the picture.
        }
      });
      slowNetwork = window.setTimeout(start, 1500);
    }
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(slowNetwork);
      window.removeEventListener("resize", resize);
    };
  }, [gate]);

  useEffect(() => {
    if (!leaving) return;
    // The choir's first phrase closes here, and a visitor who skips wants quiet.
    stopAnthem(FADE_MS);
    const timer = window.setTimeout(() => callbacks.current.onDone(), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [leave]);

  useEffect(() => {
    skipRef.current?.focus({ preventScroll: true });
  }, [gate]);

  return createPortal(
    <section
      aria-label="Champions League opening"
      className={cn(
        "fixed inset-0 z-[200] overflow-hidden bg-[#020412] font-sans text-white transition-opacity duration-700",
        leaving && "pointer-events-none opacity-0"
      )}
    >
      {/* The lights come up on the ground when the choir enters; the stars play over it. */}
      <ChampionsStadium
        className={cn("transition-opacity duration-1000", revealed || gate ? "opacity-100" : "opacity-0")}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full mix-blend-screen" aria-hidden="true" />
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#020412] via-[#020412]/70 to-transparent transition-opacity duration-1000",
          revealed || gate ? "opacity-100" : "opacity-0"
        )}
      />

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <ChampionsTrophy
          className={cn(
            "h-[44vh] max-h-[420px] drop-shadow-[0_0_45px_rgba(125,170,255,0.75)] transition-all duration-1000 ease-out",
            revealed || gate ? "translate-y-0 scale-100 opacity-100" : "translate-y-10 scale-50 opacity-0"
          )}
        />
        <p
          className={cn(
            "mt-6 bg-gradient-to-b from-white via-slate-100 to-slate-400 bg-clip-text text-3xl font-extrabold uppercase leading-none text-transparent drop-shadow-[0_3px_14px_rgba(2,6,30,0.9)] transition-all duration-1000 ease-out sm:text-6xl",
            revealed || gate ? "tracking-[0.06em] opacity-100" : "tracking-[0.45em] opacity-0"
          )}
        >
          Champions League
        </p>
        <p
          className={cn(
            "mt-3 text-sm font-medium text-sky-200 transition-opacity delay-300 duration-1000 sm:text-lg",
            revealed || gate ? "opacity-100" : "opacity-0"
          )}
        >
          {COMMUNITY.name}
        </p>
        {gate && (
          <div className="pointer-events-auto mt-8">
            <Button
              ref={skipRef}
              onClick={onEnter}
              className="h-12 rounded-full bg-sky-300 px-8 text-base font-bold text-[#0b1450] hover:bg-sky-200"
            >
              Enter the stadium
            </Button>
          </div>
        )}
      </div>

      <div className="absolute bottom-5 right-5 flex gap-2">
        <Button
          variant="ghost"
          onClick={() => onSoundChange(!soundOn)}
          aria-pressed={soundOn}
          aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
          className={cn(controlClass, "w-9 px-0")}
        >
          {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </Button>
        <Button ref={gate ? undefined : skipRef} variant="ghost" onClick={leave} className={controlClass}>
          Skip
        </Button>
      </div>
    </section>,
    document.body
  );
}

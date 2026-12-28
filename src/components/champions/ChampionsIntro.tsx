// src/components/champions/ChampionsIntro.tsx
"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { playTheme, stopTheme } from "@/lib/champions-intro";
import { ChampionsTrophy } from "./ChampionsTrophy";
import { CAPTIONS, CHOIR_AT, SETTLED, drawIntro, prepareIntro } from "./intro-scene";
import { CUP_NAME } from "@/lib/champions-league";
import { COMMUNITY } from "@/config/community";

const END_AT = 8;
const FADE_MS = 700;
/** The middle of the cup's body, as a share of the trophy's height. The last star breaks behind it. */
const HEART = 0.42;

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
  const trophyRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const [revealed, setRevealed] = useState(false);
  const [caption, setCaption] = useState(-1);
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
    /** Lowered while playing on a computer that cannot keep up; soft light hides it well. */
    let quality = 1;
    let slow = 0;
    let last = 0;

    const draw = (t: number) => {
      const trophy = trophyRef.current;
      const focus = trophy ? (trophy.offsetTop + trophy.offsetHeight * HEART) / window.innerHeight : undefined;
      drawIntro(ctx, window.innerWidth, window.innerHeight, t, focus);
    };
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, Math.max(1, 1920 / window.innerWidth), 2) * quality;
      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      // Behind the Enter button the lamps are already lit; otherwise the ground is still dark.
      if (startedAt === null) draw(gate ? SETTLED : 0);
    };
    resize();
    prepareIntro(window.innerWidth, window.innerHeight);
    window.addEventListener("resize", resize);

    const tick = (now: number) => {
      const t = (now - (startedAt ?? now)) / 1000;
      slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 1);
      last = now;
      if (slow > 8 && quality > 0.5) {
        quality -= 0.25;
        slow = 0;
        resize();
      }
      draw(t);
      setCaption(t >= CHOIR_AT - 0.15 ? -1 : CAPTIONS.filter(([at]) => t >= at).length - 1);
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
      playTheme().then(start, (err: unknown) => {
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
    // The theme's first phrase closes here, and a visitor who skips wants quiet.
    stopTheme(FADE_MS);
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

  const shown = revealed || gate;
  return createPortal(
    <section
      aria-label={`${CUP_NAME} opening`}
      className={cn(
        "fixed inset-0 z-[200] overflow-hidden bg-[#020617] font-sans text-white transition-opacity duration-700",
        leaving && "pointer-events-none opacity-0"
      )}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#020617] via-[#020617]/60 to-transparent transition-opacity duration-1000",
          shown ? "opacity-100" : "opacity-0"
        )}
      />

      {/* What the stars have reached */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[13%] text-center">
        {CAPTIONS.map(([, text], i) => (
          <p
            key={text}
            className={cn(
              "absolute inset-x-0 top-0 text-[clamp(1.75rem,min(8vw,6vh),3rem)] font-extrabold transition-all duration-300 ease-out",
              i === caption ? "translate-y-0 opacity-100" : "opacity-0",
              i < caption || caption < 0 ? "-translate-y-4" : i > caption && "translate-y-4"
            )}
          >
            {text}
          </p>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <div ref={trophyRef}>
          <ChampionsTrophy
            className={cn(
              "h-[46vh] max-h-[460px] origin-[50%_42%] transition-[transform,opacity] duration-1000 ease-[cubic-bezier(0.2,1.3,0.4,1)]",
              shown ? "scale-100 opacity-100" : "scale-[0.15] opacity-0"
            )}
          />
        </div>
        <p
          className={cn(
            "mt-[min(1.5rem,3vh)] bg-[linear-gradient(100deg,#fff_0%,#cfdfff_38%,#6f9dff_50%,#cfdfff_62%,#fff_100%)] bg-[length:300%_100%] bg-clip-text text-[clamp(2.25rem,min(10vw,9vh),4.5rem)] font-extrabold uppercase leading-none tracking-[0.06em] text-transparent delay-200 ease-out [transition-duration:900ms,900ms,2400ms] [transition-property:opacity,transform,background-position]",
            shown ? "translate-y-0 opacity-100 [background-position:0%_0]" : "translate-y-6 opacity-0 [background-position:100%_0]"
          )}
        >
          {CUP_NAME}
        </p>
        <p
          className={cn(
            "mt-[min(0.75rem,1.5vh)] text-sm font-medium text-blue-100 transition-opacity delay-500 duration-1000 sm:text-lg",
            shown ? "opacity-100" : "opacity-0"
          )}
        >
          {COMMUNITY.name}
        </p>
        {gate && (
          <div className="pointer-events-auto mt-[min(2rem,4vh)]">
            <Button
              ref={skipRef}
              onClick={onEnter}
              className="h-12 rounded-full bg-[#ffffff] px-8 text-base font-bold text-[#071033] hover:bg-[#dbe7ff]"
            >
              Enter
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

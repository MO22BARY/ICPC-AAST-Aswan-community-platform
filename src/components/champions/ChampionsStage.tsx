// src/components/champions/ChampionsStage.tsx
// The live draw: the host takes a ball from the bowl by hand, the name comes out, and the
// big screen fills with that player's opponents by itself.
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { championsFormat, drawSteps, stageAt } from "@/lib/champions-league";
import type { ChampionsEditionView, ChampionsEntryView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { quietButton } from "./ChampionsRegistration";
import { DrawBowl } from "./DrawBowl";
import { FLY_AND_OPEN_MS, FlyingBall } from "./FlyingBall";

/** Names spin, then pot 1 settles, then pot 2, and so on. */
const FIRST_POT_MS = 500;
const NEXT_POT_MS = 280;
const STIR_MS = 500;
/** How long the name stands alone before the opponents follow. */
const NAME_MS = 700;
/** More than this and the balls stand above the rim. */
const BOWL_HOLDS = 18;

/**
 * Follows a new ball from the bowl to the name. Someone who arrives after it was
 * opened, or who asked for less motion, sees the name straight away.
 */
function useBall(step: number): "stirring" | "flying" | "open" {
  const [seen, setSeen] = useState(step);
  const [flying, setFlying] = useState(false);
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setFlying(false);
    if (seen === step || !stageAt(step).awaitingOpponents || calm) {
      setSeen(step);
      return;
    }
    const timers = [
      window.setTimeout(() => setFlying(true), STIR_MS),
      window.setTimeout(() => setSeen(step), STIR_MS + FLY_AND_OPEN_MS),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // `seen` is only the starting point; reacting to it would restart the ball.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  if (seen === step || !stageAt(step).awaitingOpponents) return "open";
  return flying ? "flying" : "stirring";
}

interface ChampionsStageProps {
  edition: ChampionsEditionView;
  step: number;
  /** Present for whoever runs the draw; everybody else only watches. */
  host?: { busy: boolean; onNext: () => void; onFinish: () => void };
  error?: string | null;
  onLeave: () => void;
}

/** One opponent line. Names spin until the computer settles this pot. */
function OpponentRow({
  pot,
  player,
  pool,
  offset,
  spinning,
}: {
  pot?: number;
  player?: ChampionsEntryView;
  pool: ChampionsEntryView[];
  offset: number;
  spinning: boolean;
}) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!spinning) return;
    const timer = window.setInterval(() => setTurn((n) => n + 1), 75);
    return () => window.clearInterval(timer);
  }, [spinning]);
  const name = spinning ? pool[(turn + offset) % pool.length]?.name : player?.name;
  return (
    <li
      className={cn(
        "flex h-11 items-center gap-2 rounded-md px-3 text-sm transition-colors duration-500 sm:h-10 sm:text-base",
        spinning ? "bg-white/5 text-emerald-200/70" : player ? "bg-white/15 text-white" : "bg-white/5"
      )}
    >
      {pot && <span className="shrink-0 text-xs font-bold text-emerald-200">Pot {pot}</span>}
      <bdi aria-hidden={spinning} className="min-w-0 flex-1 truncate text-left font-semibold">
        {name}
      </bdi>
      {!spinning && player?.group && (
        <span className="hidden max-w-[40%] truncate text-xs text-zinc-300 sm:block">{player.group}</span>
      )}
    </li>
  );
}

function BigScreen({ edition, step }: { edition: ChampionsEditionView; step: number }) {
  const { pots, matchesEach, opponents } = championsFormat(edition);
  /** Lines on each side; with an odd number of matches one side has one fewer. */
  const lines = Math.ceil(matchesEach / 2);
  const { ballsOpen, awaitingOpponents } = stageAt(step);
  const current = edition.entries.find((e) => ballsOpen > 0 && e.drawOrder === ballsOpen - 1);
  const [settled, setSettled] = useState(0);

  // This component is keyed by step, so it mounts exactly when the button is pressed.
  useEffect(() => {
    if (awaitingOpponents) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm) {
      setSettled(lines);
      return;
    }
    const timers = Array.from({ length: lines }, (_, p) =>
      window.setTimeout(() => setSettled(p + 1), FIRST_POT_MS + p * NEXT_POT_MS)
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [awaitingOpponents, lines]);

  if (!current) return null;
  const byId = new Map(edition.entries.map((e) => [e.id, e]));
  const column = (side: "home" | "away"): (ChampionsEntryView | undefined)[] =>
    awaitingOpponents
      ? Array.from({ length: lines }, () => undefined)
      : edition.matches
          .filter((m) => (side === "home" ? m.homeId : m.awayId) === current.id)
          .map((m) => byId.get(side === "home" ? m.awayId : m.homeId))
          .sort((a, b) => (a?.pot ?? 0) - (b?.pot ?? 0));

  return (
    <div className="w-full max-w-4xl">
      <div className={cn("text-center", awaitingOpponents && "motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in motion-safe:duration-700")}>
        {pots > 1 && <p className="text-sm font-semibold text-emerald-200">Pot {current.pot}</p>}
        <p aria-live="polite" className="mt-1 text-3xl font-extrabold leading-tight text-white sm:text-5xl">
          <bdi>{current.name}</bdi>
        </p>
        <p className="mt-1 text-sm text-zinc-300">
          {current.members.length > 0 ? (
            <bdi>{current.members.map((m) => m.name).join(", ")}</bdi>
          ) : (
            <span className="font-mono text-emerald-200">@{current.cfHandle}</span>
          )}
          {current.group && <span className="ml-3">{current.group}</span>}
        </p>
        <p className="mt-2 text-sm font-semibold text-emerald-100 sm:text-base">
          {awaitingOpponents
            ? `Who are the ${opponents} opponents?`
            : `${opponents} opponents, ${matchesEach} separate matches`}
        </p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-6">
        {(["home", "away"] as const).map((side) => (
          <section key={side} aria-label={side === "home" ? "Home matches" : "Away matches"}>
            <h3
              className={cn(
                "border-b-2 pb-2 text-base font-extrabold text-white sm:text-lg",
                side === "home" ? "border-emerald-300" : "border-zinc-200"
              )}
            >
              {side === "home" ? "Home" : "Away"}
              <span className="block text-xs font-medium text-zinc-300 sm:text-sm">
                {side === "home" ? "This side picks the topic" : "The opponent picks the topic"}
              </span>
            </h3>
            <ul className="mt-2 space-y-1.5">
              {column(side).map((player, p) => (
                <OpponentRow
                  key={p}
                  pot={pots > 1 ? p + 1 : undefined}
                  player={player}
                  pool={edition.entries.filter((e) => (pots === 1 || e.pot === p + 1) && e.id !== current.id)}
                  offset={p + (side === "home" ? 0 : 2)}
                  spinning={!awaitingOpponents && p >= settled}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export function ChampionsStage({ edition, step, host, error, onLeave }: ChampionsStageProps) {
  const { pots, potSize } = championsFormat(edition);
  const { ballsOpen, awaitingOpponents } = stageAt(step);
  const done = step >= drawSteps(edition.players);
  const ball = useBall(step);
  // One press for each player: the opponents follow the name without a second one.
  const next = useRef(host?.onNext);
  next.current = host?.onNext;
  const followed = useRef(-1);
  const follow = Boolean(host && !host.busy && awaitingOpponents && ball === "open");
  useEffect(() => {
    if (!follow || followed.current === step) return;
    const timer = window.setTimeout(() => {
      followed.current = step;
      next.current?.();
    }, NAME_MS);
    return () => window.clearTimeout(timer);
  }, [follow, step]);
  /** The bowl in use: the next one, or while a ball is on its way, the one it left. */
  const activePot = Math.floor((ball === "open" ? ballsOpen : ballsOpen - 1) / potSize);
  const root = useRef<HTMLElement>(null);
  const leave = useRef(onLeave);
  leave.current = onLeave;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Four bowls share the width a phone has; two can be the centrepiece.
  const bowlWidth = pots <= 2 ? "max-w-36 sm:max-w-44" : "max-w-36";

  const prompt = useMemo(() => {
    const from = pots > 1 ? `pot ${activePot + 1}` : "the bowl";
    if (done) return "That completes the draw.";
    if (ball !== "open") return `A ball from ${from}.`;
    if (awaitingOpponents) return "The opponents are coming.";
    return host ? `Take a ball from ${from}.` : `The next ball comes from ${from}.`;
  }, [done, awaitingOpponents, host, activePot, ball, pots]);

  return createPortal(
    <section
      ref={root}
      tabIndex={-1}
      aria-label="Live draw"
      className="fixed inset-0 z-[150] flex flex-col overflow-y-auto bg-[radial-gradient(ellipse_at_50%_35%,#17492f_0%,#0a2015_38%,#040a07_80%)] font-sans text-white outline-none"
    >
      {/* Plain divs: the winter themes repaint every <header> and <footer>. */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-8 sm:py-5">
        <p className="truncate text-sm font-bold sm:text-base">{edition.title}</p>
        <div className="flex shrink-0 items-center gap-3">
          <span className="font-mono text-sm text-emerald-200">
            {ballsOpen}/{edition.players}
          </span>
          <Button variant="ghost" className={quietButton} onClick={onLeave}>
            {done ? "See the results" : "Leave"}
          </Button>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-2 sm:px-8">
        {ball === "flying" ? (
          <FlyingBall bowl={() => root.current?.querySelector(`[data-bowl="${activePot}"]`) ?? null} />
        ) : ball === "stirring" ? (
          <p className="text-4xl font-extrabold text-emerald-100 motion-safe:animate-pulse sm:text-6xl">
            {pots > 1 ? `Pot ${activePot + 1}` : "Who is next?"}
          </p>
        ) : ballsOpen > 0 ? (
          <BigScreen key={step} edition={edition} step={step} />
        ) : (
          <p className="text-center text-4xl font-extrabold uppercase tracking-wide sm:text-7xl">The draw</p>
        )}
      </div>

      <div className="px-4 pb-5 pt-3 sm:px-8 sm:pb-5">
        {error && (
          <p role="alert" className="mb-3 text-center text-sm font-semibold text-amber-200">
            {error}
          </p>
        )}
        <div className="flex min-h-14 items-center justify-center gap-3">
          {/* Only when the automatic step was refused */}
          {host && error && awaitingOpponents && ball === "open" ? (
            <Button
              disabled={host.busy}
              onClick={host.onNext}
              className="h-14 rounded-full bg-amber-300 px-10 text-lg font-extrabold text-[#04150c] shadow-[0_0_40px_rgba(252,211,77,0.5)] hover:bg-amber-200"
            >
              Draw the opponents
            </Button>
          ) : (
            <p className="text-base font-semibold text-emerald-100">{prompt}</p>
          )}
        </div>
        <div className="mx-auto mt-1 flex justify-center gap-3 sm:gap-10">
          {Array.from({ length: pots }, (_, p) => {
            const out = Math.max(0, Math.min(potSize, ballsOpen - p * potSize));
            const stirring = ball === "stirring" && p === activePot;
            const lit = p === activePot && !done && (ball !== "open" || !awaitingOpponents);
            const active = lit && ball === "open";
            const bowl = (
              <>
                <span
                  data-bowl={p}
                  className={cn(
                    "block transition-[filter] duration-500",
                    lit && "drop-shadow-[0_0_22px_rgba(90,255,160,0.5)]"
                  )}
                >
                  {/* The ball leaves the pile only when it is lifted out. */}
                  <DrawBowl count={Math.min(BOWL_HOLDS, potSize - out + (stirring ? 1 : 0))} stirring={stirring} active={lit} />
                </span>
                {pots > 1 && (
                  <span className="block text-center text-xs font-bold text-emerald-200 sm:text-sm">Pot {p + 1}</span>
                )}
              </>
            );
            return host && active ? (
              <button
                key={p}
                type="button"
                disabled={host.busy}
                onClick={host.onNext}
                aria-label={pots > 1 ? `Take a ball from pot ${p + 1}` : "Take a ball from the bowl"}
                className={cn("block w-full rounded-lg outline-none transition-transform hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-white", bowlWidth)}
              >
                {bowl}
              </button>
            ) : (
              <div key={p} className={cn("w-full", bowlWidth)}>
                {bowl}
              </div>
            );
          })}
        </div>
        {host && !done && (
          <div className="mt-3 text-center">
            <Button
              variant="ghost"
              disabled={host.busy}
              onClick={host.onFinish}
              className="h-8 text-xs text-zinc-300 hover:bg-white/10 hover:text-white"
            >
              Reveal the rest now
            </Button>
          </div>
        )}
      </div>
    </section>,
    document.body
  );
}

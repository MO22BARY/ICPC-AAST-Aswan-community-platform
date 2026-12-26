// src/components/champions/ChampionsDraw.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Play, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { championsFormat } from "@/lib/champions-league";
import type { ChampionsEditionView, ChampionsEntryView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { quietButton } from "./ChampionsRegistration";

/** The whole replay takes about this long, whatever the size of the field. */
const REPLAY_MS = 14_000;
const TURN_MS = { min: 450, max: 1_000 };

const SIDES = {
  home: { title: "Home", hint: "picks the topic", text: "text-emerald-300", line: "border-emerald-300/60", chip: "bg-emerald-300/20 ring-2 ring-emerald-300" },
  away: { title: "Away", hint: "opponent picks the topic", text: "text-white", line: "border-white/50", chip: "bg-white/20 ring-2 ring-white/70" },
} as const;
type Side = keyof typeof SIDES;

/**
 * What the draw decided. One player stands at the root with their opponents under them,
 * and the same opponents light up in the pots below. Any name can be picked, or the draw
 * plays itself through in the order the balls came out.
 */
export function ChampionsDraw({
  edition,
  myEntryId,
}: {
  edition: ChampionsEditionView;
  myEntryId: string | null;
}) {
  const { pots } = championsFormat(edition);
  const order = useMemo(
    () => [...edition.entries].sort((a, b) => (a.drawOrder ?? 0) - (b.drawOrder ?? 0)),
    [edition.entries]
  );
  const [picked, setPicked] = useState<string | null>(null);
  /** Whose turn it is in the replay; null while it is not running. */
  const [turn, setTurn] = useState<number | null>(null);

  const playing = turn !== null;
  useEffect(() => {
    if (turn === null) return;
    const wait = Math.min(TURN_MS.max, Math.max(TURN_MS.min, REPLAY_MS / order.length));
    const timer = window.setTimeout(() => setTurn(turn + 1 < order.length ? turn + 1 : null), wait);
    return () => window.clearTimeout(timer);
  }, [turn, order.length]);

  const current =
    (turn !== null ? order[turn] : order.find((e) => e.id === (picked ?? myEntryId))) ?? order[0];
  const opponents = useMemo(() => {
    const byId = new Map(edition.entries.map((e) => [e.id, e]));
    const met = (side: Side) =>
      edition.matches
        .filter((m) => (side === "home" ? m.homeId : m.awayId) === current?.id)
        .map((m) => byId.get(side === "home" ? m.awayId : m.homeId))
        .filter((e): e is ChampionsEntryView => Boolean(e))
        .sort((a, b) => (a.pot ?? 0) - (b.pot ?? 0));
    return { home: met("home"), away: met("away") };
  }, [edition, current?.id]);
  if (!current) return null;

  const noun = edition.teamSize > 1 ? "team" : "player";
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-200">
          {playing ? (
            <span className="font-mono">
              {turn + 1}/{order.length}
            </span>
          ) : (
            `Pick a ${noun} to see who they play.`
          )}
        </p>
        <Button variant="ghost" className={quietButton} onClick={() => setTurn(playing ? null : 0)}>
          {playing ? <SkipForward className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {playing ? "Skip" : "Play the draw"}
        </Button>
      </div>

      {/* The picked player at the root, one branch for each side */}
      <section aria-label={`Opponents of ${current.name}`} className="mx-auto mt-5 max-w-3xl">
        <div className="flex justify-center">
          <p
            key={current.id}
            className="max-w-full truncate rounded-full bg-amber-300 px-6 py-2.5 text-lg font-extrabold text-[#04150c] shadow-[0_0_28px_rgba(252,211,77,0.45)] motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-300 sm:text-2xl"
          >
            <bdi>{current.name}</bdi>
          </p>
        </div>
        <div aria-hidden="true" className="mx-auto h-5 w-0 border-l-2 border-amber-300/70" />
        <div className="grid grid-cols-2">
          {(["home", "away"] as const).map((side) => (
            <div key={side}>
              <div
                aria-hidden="true"
                className={cn(
                  "h-5 border-t-2",
                  SIDES[side].line,
                  side === "home" ? "ml-[50%] rounded-tl-xl border-l-2" : "mr-[50%] rounded-tr-xl border-r-2"
                )}
              />
              <div className="px-1.5 sm:px-3">
                <h3 className={cn("text-center text-sm font-bold", SIDES[side].text)}>
                  {SIDES[side].title}
                  <span className="block text-xs font-medium text-zinc-300">{SIDES[side].hint}</span>
                </h3>
                <ul className="mt-3 space-y-2">
                  {opponents[side].map((e, i) => (
                    <li
                      key={`${current.id}${e.id}`}
                      style={{ animationDelay: `${i * 60}ms` }}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white [animation-fill-mode:both] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 motion-safe:duration-300 sm:text-base",
                        side === "home" ? "bg-emerald-300/15" : "bg-white/10"
                      )}
                    >
                      <bdi className="min-w-0 flex-1 truncate text-left">{e.name}</bdi>
                      {pots > 1 && <span className="shrink-0 text-xs font-medium text-zinc-300">Pot {e.pot}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Everybody, by pot */}
      <div className="mt-8 space-y-5 border-t border-white/15 pt-6">
        {Array.from({ length: pots }, (_, p) => (
          <section key={p} aria-label={pots > 1 ? `Pot ${p + 1}` : `Every ${noun}`}>
            {pots > 1 && <h3 className="mb-2.5 text-sm font-bold text-emerald-200">Pot {p + 1}</h3>}
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {order
                .filter((e) => pots === 1 || e.pot === p + 1)
                .map((e) => {
                  const plays = (["home", "away"] as const).filter((side) => opponents[side].some((o) => o.id === e.id));
                  const me = e.id === current.id;
                  const toCome = playing && order.indexOf(e) > turn;
                  return (
                    <li key={e.id}>
                      <button
                        type="button"
                        aria-pressed={me}
                        onClick={() => {
                          setTurn(null);
                          setPicked(e.id);
                        }}
                        className={cn(
                          "flex h-11 w-full items-center gap-2 rounded-lg bg-white/[0.07] px-3 text-sm text-white outline-none transition-[background-color,box-shadow,opacity] duration-300 hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white",
                          plays[0] && cn("font-bold", SIDES[plays[0]].chip),
                          me && "bg-amber-300 font-bold text-[#04150c] hover:bg-amber-200",
                          toCome && !plays.length && "opacity-40"
                        )}
                      >
                        <bdi className="min-w-0 flex-1 truncate text-left">{e.name}</bdi>
                        {plays.length > 0 && (
                          <span className="shrink-0 text-xs font-medium">{plays.map((s) => SIDES[s].title).join(", ")}</span>
                        )}
                        {e.id === myEntryId && !plays.length && (
                          <span className={cn("shrink-0 text-xs font-medium", !me && "text-emerald-200")}>You</span>
                        )}
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

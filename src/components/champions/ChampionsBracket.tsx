// src/components/champions/ChampionsBracket.tsx
"use client";

import React, { useMemo } from "react";
import { knockoutRounds, ROUND_LABEL, tiesIn } from "@/lib/champions-match";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";

type Light = "off" | "won" | "gold";
const LIGHT: Record<Light, string> = {
  off: "border-white/20",
  won: "border-emerald-300 drop-shadow-[0_0_5px_rgba(110,255,170,0.9)]",
  gold: "z-10 border-amber-300 drop-shadow-[0_0_6px_rgba(252,211,77,0.95)]",
};

/**
 * The branch from a match to the one above it. It lights when the match has a winner, so
 * a player's way to the root is one bright line; the champion's turns to gold.
 */
function Branch({ slot, pairs, light }: { slot: number; pairs: boolean; light: Light }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute left-full w-3 transition-[border-color,filter] duration-1000",
        LIGHT[light],
        !pairs
          ? "top-1/2 border-t-2"
          : slot % 2
            ? "bottom-1/2 h-1/2 rounded-br-md border-b-2 border-r-2"
            : "top-1/2 h-1/2 rounded-tr-md border-r-2 border-t-2"
      )}
    />
  );
}

/** The knockouts as the tree they are. Places still open show who is already waiting in them. */
export function ChampionsBracket({
  edition,
  myEntryId,
  selectedId,
  onSelect,
}: {
  edition: ChampionsEditionView;
  myEntryId: string | null;
  selectedId: string | null;
  onSelect: (matchId: string) => void;
}) {
  const rounds = knockoutRounds(edition);
  const names = useMemo(() => new Map(edition.entries.map((e) => [e.id, e.name])), [edition.entries]);
  const at = (round: string, slot: number) =>
    edition.knockouts.find((m) => m.round === round && m.slot === slot);

  const champion = at("FINAL", 0)?.winnerId ?? null;
  const lightOf = (winnerId?: string | null): Light => (!winnerId ? "off" : winnerId === champion ? "gold" : "won");

  const waiting = (r: number, slot: number): (string | null)[] => {
    if (r === 0) return [null, null];
    if (rounds[r - 1] === "PLAYOFF") {
      return [edition.entries.find((e) => e.slot === slot)?.id ?? null, at("PLAYOFF", slot)?.winnerId ?? null];
    }
    return [slot * 2, slot * 2 + 1].map((s) => at(rounds[r - 1], s)?.winnerId ?? null);
  };

  return (
    <div>
      <div className="overflow-x-auto pb-2" tabIndex={0} role="region" aria-label="Knockout bracket">
        <div className="flex min-w-max gap-6 px-0.5">
          {rounds.map((round, r) => (
            <section key={round} className="flex w-52 shrink-0 flex-col lg:w-auto lg:min-w-48 lg:flex-1">
              <h3
                className={cn(
                  "whitespace-nowrap border-b border-white/25 pb-2 text-sm font-bold",
                  round === "FINAL" ? "text-amber-300" : "text-emerald-200"
                )}
              >
                {ROUND_LABEL[round]}
              </h3>
              <ol className="flex flex-1 flex-col pt-3">
                {Array.from({ length: tiesIn(round, edition) }, (_, slot) => {
                  const match = at(round, slot);
                  const sides = match ? [match.homeId, match.awayId] : waiting(r, slot);
                  const started = match && (match.status !== "SCHEDULED" || match.period !== "NORMAL");
                  const row = (id: string | null, side: number) => {
                    const pens = match && match.homePens + match.awayPens > 0;
                    return (
                      <span key={side} className="flex items-center gap-2 px-3 py-1.5">
                        <bdi
                          className={cn(
                            "min-w-0 flex-1 truncate text-left",
                            !id && "text-zinc-400",
                            id && id === myEntryId && "text-emerald-200",
                            match?.winnerId === id && id
                              ? cn("font-bold", round === "FINAL" ? "text-amber-300" : "text-emerald-300")
                              : match?.winnerId && "text-zinc-400"
                          )}
                        >
                          {id ? names.get(id) : <span className="text-zinc-500">TBD</span>}
                        </bdi>
                        {started && (
                          <span className="font-mono font-bold">
                            {side ? match.awayGoals : match.homeGoals}
                            {pens && (
                              <span className="ml-1 font-normal text-zinc-300">({side ? match.awayPens : match.homePens})</span>
                            )}
                          </span>
                        )}
                      </span>
                    );
                  };
                  const crowned = round === "FINAL" && Boolean(match?.winnerId);
                  const box = cn(
                    "block w-full rounded-xl py-1.5 text-sm text-white",
                    match ? "bg-white/[0.08]" : "bg-white/[0.035]",
                    crowned && "bg-amber-300/10 shadow-[0_0_24px_rgba(252,211,77,0.35)] ring-2 ring-amber-300"
                  );
                  /** Somebody has already climbed here from the round below. */
                  const reached = sides.filter((id, side) => id && (rounds[r - 1] !== "PLAYOFF" || side === 1));
                  return (
                    <li key={slot} className="relative flex flex-1 items-center py-1.5">
                      {r > 0 && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute right-full top-1/2 w-3 border-t-2 transition-[border-color,filter] duration-1000",
                            LIGHT[reached.includes(champion) ? "gold" : reached.length ? "won" : "off"]
                          )}
                        />
                      )}
                      {r < rounds.length - 1 && (
                        <Branch slot={slot} pairs={round !== "PLAYOFF"} light={lightOf(match?.winnerId)} />
                      )}
                      {match ? (
                        <button
                          type="button"
                          aria-pressed={match.id === selectedId}
                          onClick={() => onSelect(match.id)}
                          className={cn(
                            box,
                            "outline-none transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white",
                            match.id === selectedId && "bg-white/20",
                            match.status === "LIVE" && "ring-1 ring-amber-300"
                          )}
                        >
                          {sides.map(row)}
                        </button>
                      ) : (
                        <div className={box}>{sides.map(row)}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

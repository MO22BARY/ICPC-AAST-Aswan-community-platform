// src/components/champions/ChampionsBracket.tsx
"use client";

import React, { useMemo } from "react";
import { championsFormat } from "@/lib/champions-league";
import { knockoutRounds, ROUND_LABEL } from "@/lib/champions-match";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";

/** The knockout bracket. Places still open show who is already waiting in them. */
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
  const { directTo } = championsFormat(edition.players);
  const rounds = knockoutRounds(directTo);
  const names = useMemo(() => new Map(edition.entries.map((e) => [e.id, e.name])), [edition.entries]);
  const at = (round: string, slot: number) =>
    edition.knockouts.find((m) => m.round === round && m.slot === slot);

  const waiting = (r: number, slot: number): (string | null)[] => {
    if (r === 0) return [null, null];
    if (r === 1) {
      return [edition.entries.find((e) => e.slot === slot)?.id ?? null, at("PLAYOFF", slot)?.winnerId ?? null];
    }
    return [slot * 2, slot * 2 + 1].map((s) => at(rounds[r - 1], s)?.winnerId ?? null);
  };

  return (
    <div>
      <h2 className="text-lg font-bold text-white">Knockouts</h2>
      <div className="mt-3 overflow-x-auto pb-2" tabIndex={0} role="region" aria-label="Knockout bracket">
        <div className="flex min-w-max gap-5">
          {rounds.map((round, r) => (
            <section key={round} className="flex w-52 shrink-0 flex-col lg:w-auto lg:min-w-44 lg:flex-1">
              <h3 className="border-b border-white/25 pb-2 text-sm font-bold text-sky-200">{ROUND_LABEL[round]}</h3>
              <ol className="flex flex-1 flex-col justify-around gap-3 pt-3">
                {Array.from({ length: r < 2 ? directTo : directTo >> (r - 1) }, (_, slot) => {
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
                            !id && "text-slate-400",
                            id && id === myEntryId && "text-sky-200",
                            match?.winnerId === id && id ? "font-bold" : match?.winnerId && "text-slate-400"
                          )}
                        >
                          {id ? names.get(id) : "To be decided"}
                        </bdi>
                        {started && (
                          <span className="font-mono font-bold">
                            {side ? match.awayGoals : match.homeGoals}
                            {pens && (
                              <span className="ml-1 font-normal text-slate-300">({side ? match.awayPens : match.homePens})</span>
                            )}
                          </span>
                        )}
                      </span>
                    );
                  };
                  const box = "block w-full rounded-lg bg-white/[0.07] py-1 text-sm text-white";
                  return (
                    <li key={slot}>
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

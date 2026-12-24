// src/components/champions/ChampionsFixtures.tsx
"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { championsFormat } from "@/lib/champions-league";
import { ROUND_LABEL } from "@/lib/champions-match";
import type { ChampionsEditionView, ChampionsMatchView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { primaryButton, quietButton } from "./ChampionsRegistration";

const cairoDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** A deadline is the midnight that ends its day, so the day to show is the one before. */
export const deadlineLabel = (at: Date | string) => cairoDay.format(new Date(at).getTime() - 60_000);

const scoreOf = (m: ChampionsMatchView) =>
  m.status === "SCHEDULED" && m.period === "NORMAL" ? "v" : `${m.homeGoals}–${m.awayGoals}`;

interface FixturesProps {
  edition: ChampionsEditionView;
  myEntryId: string | null;
  selectedId: string | null;
  onSelect: (matchId: string) => void;
}

const rowButton =
  "min-h-11 w-full border-b border-white/10 px-2 py-2 text-sm outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white";

export function ChampionsFixtures({ edition, myEntryId, selectedId, onSelect }: FixturesProps) {
  const days = championsFormat(edition.players).matchesPerPlayer;
  // Opens on the first matchday that still has something to play.
  const [day, setDay] = useState(
    () =>
      Array.from({ length: days }, (_, i) => i + 1).find((d) =>
        edition.matches.some((m) => m.matchday === d && m.status !== "FINISHED")
      ) ?? days
  );
  const byId = useMemo(() => new Map(edition.entries.map((e) => [e.id, e])), [edition.entries]);
  const matches = edition.matches.filter((m) => m.matchday === day);
  const deadline = matches[0]?.playBy;

  return (
    <div>
      <h2 className="text-lg font-bold text-white">Fixtures</h2>
      <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Matchday">
        <span className="mr-2 w-full text-sm text-slate-300 sm:w-auto">Matchday</span>
        {Array.from({ length: days }, (_, i) => i + 1).map((n) => (
          <Button
            key={n}
            variant="ghost"
            aria-pressed={n === day}
            onClick={() => setDay(n)}
            className={cn("h-9 w-9 font-mono", n === day ? primaryButton : quietButton, "px-0")}
          >
            {n}
          </Button>
        ))}
        {deadline && <span className="ml-auto text-sm text-slate-300">Play by {deadlineLabel(deadline)}</span>}
      </div>
      <ul className="mt-4">
        {matches.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              aria-pressed={m.id === selectedId}
              onClick={() => onSelect(m.id)}
              className={cn(
                rowButton,
                "grid grid-cols-[1fr_auto_1fr] items-center gap-3",
                m.id === selectedId && "bg-white/15"
              )}
            >
              {[m.homeId, m.awayId].map((id, side) => (
                <React.Fragment key={id}>
                  {side === 1 && (
                    <span
                      className={cn(
                        "min-w-9 text-center font-mono text-xs",
                        m.status === "LIVE"
                          ? "font-bold text-amber-300"
                          : m.status === "FINISHED"
                            ? "text-sm font-bold text-white"
                            : "text-slate-400"
                      )}
                    >
                      {scoreOf(m)}
                      {m.status === "LIVE" && <span className="block font-sans">Live</span>}
                    </span>
                  )}
                  <bdi
                    className={cn(
                      "truncate font-medium",
                      side === 0 ? "text-right" : "text-left",
                      id === myEntryId ? "font-bold text-sky-200" : "text-white"
                    )}
                  >
                    {byId.get(id)?.name}
                  </bdi>
                </React.Fragment>
              ))}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Everything this player has to play, in order, knockouts last. */
export function MyMatches({ edition, myEntryId, selectedId, onSelect }: FixturesProps) {
  const mine = [
    ...[...edition.matches].sort((a, b) => (a.matchday ?? 0) - (b.matchday ?? 0)),
    ...edition.knockouts,
  ].filter((m) => m.homeId === myEntryId || m.awayId === myEntryId);
  if (!mine.length) return null;
  return (
    <div className="min-w-0">
      <h2 className="text-lg font-bold text-white">Your matches</h2>
      <ol className="mt-3">
        {mine.map((m) => {
          const atHome = m.homeId === myEntryId;
          const rival = edition.entries.find((e) => e.id === (atHome ? m.awayId : m.homeId));
          return (
            <li key={m.id}>
              <button
                type="button"
                aria-pressed={m.id === selectedId}
                onClick={() => onSelect(m.id)}
                className={cn(rowButton, "flex items-center gap-3", m.id === selectedId && "bg-white/15")}
              >
                <span className="min-w-5 text-left font-mono text-slate-300" title={ROUND_LABEL[m.round]}>
                  {m.round === "LEAGUE" ? m.matchday : m.round === "PLAYOFF" ? "PO" : m.round === "FINAL" ? "F" : m.round}
                </span>
                <bdi className="min-w-0 flex-1 truncate text-left font-medium text-white">{rival?.name}</bdi>
                {scoreOf(m) !== "v" && <span className="font-mono font-bold text-white">{scoreOf(m)}</span>}
                <span className={cn("w-10 text-xs font-bold", atHome ? "text-sky-300" : "text-violet-300")}>
                  {atHome ? "Home" : "Away"}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

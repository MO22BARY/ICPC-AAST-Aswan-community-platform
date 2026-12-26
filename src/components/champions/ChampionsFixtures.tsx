// src/components/champions/ChampionsFixtures.tsx
"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ROUND_LABEL } from "@/lib/champions-match";
import type { ChampionsEditionView, ChampionsMatchView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { primaryButton, quietButton, SectionHead } from "./ui";

const cairoDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** A deadline is the midnight that ends its day, so the day to show is the one before. */
export const deadlineLabel = (at: Date | string) => cairoDay.format(new Date(at).getTime() - 60_000);

/** Nothing to show before the first whistle; a tie-break still to come keeps its score. */
const scoreOf = (m: ChampionsMatchView) =>
  m.status === "SCHEDULED" && m.period === "NORMAL" ? null : `${m.homeGoals}–${m.awayGoals}`;

interface FixturesProps {
  edition: ChampionsEditionView;
  myEntryId: string | null;
  selectedId: string | null;
  onSelect: (matchId: string) => void;
}

const row = (selected: boolean) =>
  cn(
    "min-h-12 w-full rounded-xl px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white",
    selected
      ? "bg-white/15 shadow-[inset_0_0_0_1px_rgba(110,231,183,0.55)]"
      : "bg-white/[0.045] hover:bg-white/10"
  );

export function ChampionsFixtures({ edition, myEntryId, selectedId, onSelect }: FixturesProps) {
  const days = Math.max(...edition.matches.map((m) => m.matchday ?? 0));
  // Opens on the matchday of the match on show above.
  const [day, setDay] = useState(() => edition.matches.find((m) => m.id === selectedId)?.matchday ?? days);
  const byId = useMemo(() => new Map(edition.entries.map((e) => [e.id, e])), [edition.entries]);
  const matches = edition.matches.filter((m) => m.matchday === day);
  const deadline = matches[0]?.playBy;

  const name = (id: string, m: ChampionsMatchView) => (
    <bdi
      className={cn(
        "truncate font-semibold",
        id === m.homeId ? "text-right" : "text-left",
        id === myEntryId ? "text-emerald-200" : m.winnerId && m.winnerId !== id ? "text-zinc-400" : "text-white"
      )}
    >
      {byId.get(id)?.name}
    </bdi>
  );

  return (
    <div>
      <SectionHead title={`Matchday ${day}`} note={deadline && `Play by ${deadlineLabel(deadline)}`}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Matchday">
          {Array.from({ length: days }, (_, i) => i + 1).map((n) => (
            <Button
              key={n}
              variant="ghost"
              aria-pressed={n === day}
              aria-label={`Matchday ${n}`}
              onClick={() => setDay(n)}
              className={cn("h-9 w-9 font-mono", n === day ? primaryButton : quietButton, "px-0")}
            >
              {n}
            </Button>
          ))}
        </div>
      </SectionHead>
      <ul className="mt-5 grid gap-2 lg:grid-cols-2">
        {matches.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              aria-pressed={m.id === selectedId}
              onClick={() => onSelect(m.id)}
              className={cn(row(m.id === selectedId), "grid grid-cols-[1fr_auto_1fr] items-center gap-3")}
            >
              {name(m.homeId, m)}
              <span
                className={cn(
                  "min-w-12 rounded-md py-1 text-center font-mono text-sm font-bold tabular-nums",
                  m.status === "LIVE"
                    ? "bg-amber-300 text-[#04150c]"
                    : scoreOf(m)
                      ? "bg-white/10 text-white"
                      : "font-normal text-zinc-400"
                )}
              >
                {scoreOf(m) ?? "vs"}
                {m.status === "LIVE" && <span className="sr-only"> live</span>}
              </span>
              {name(m.awayId, m)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const RESULT = {
  W: { word: "Won", look: "bg-emerald-300 text-[#04150c]" },
  D: { word: "Drawn", look: "bg-zinc-300 text-[#04150c]" },
  L: { word: "Lost", look: "bg-white/15 text-zinc-200" },
} as const;

/** Everything this player has to play, in order, knockouts last. */
export function MyMatches({ edition, myEntryId, selectedId, onSelect }: FixturesProps) {
  const mine = [
    ...[...edition.matches].sort((a, b) => (a.matchday ?? 0) - (b.matchday ?? 0)),
    ...edition.knockouts,
  ].filter((m) => m.homeId === myEntryId || m.awayId === myEntryId);
  if (!mine.length) return null;
  return (
    <ol className="space-y-2">
      {mine.map((m) => {
        const atHome = m.homeId === myEntryId;
        const rival = edition.entries.find((e) => e.id === (atHome ? m.awayId : m.homeId));
        const result =
          m.status !== "FINISHED"
            ? null
            : RESULT[m.winnerId === myEntryId ? "W" : m.winnerId || m.decidedBy === "VOID" ? "L" : "D"];
        return (
          <li key={m.id}>
            <button
              type="button"
              aria-pressed={m.id === selectedId}
              onClick={() => onSelect(m.id)}
              className={cn(row(m.id === selectedId), "flex items-center gap-3 text-left")}
            >
              <span className="min-w-0 flex-1">
                <bdi className="block truncate font-semibold text-white">{rival?.name}</bdi>
                <span className="block text-xs text-zinc-300">
                  {m.round === "LEAGUE" ? `Matchday ${m.matchday}` : ROUND_LABEL[m.round]},{" "}
                  <span className={cn("font-bold", atHome && "text-emerald-300")}>{atHome ? "home" : "away"}</span>
                </span>
              </span>
              {scoreOf(m) && (
                <span className="font-mono text-base font-bold tabular-nums text-white">{scoreOf(m)}</span>
              )}
              {(m.status === "LIVE" || result) && (
                <span
                  className={cn(
                    "w-14 rounded-full text-center text-xs font-bold leading-6",
                    result?.look ?? "bg-amber-300 text-[#04150c]"
                  )}
                >
                  {result?.word ?? "Live"}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

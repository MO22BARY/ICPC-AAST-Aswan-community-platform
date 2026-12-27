// src/components/champions/ChampionsFixtures.tsx
"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { knockoutRounds, ROUND_LABEL } from "@/lib/champions-match";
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
const scoreOf = (m: ChampionsMatchView) => {
  if (m.status === "SCHEDULED" && m.period === "NORMAL") return null;
  const pens = m.homePens + m.awayPens > 0 ? ` (${m.homePens}–${m.awayPens})` : "";
  return `${m.homeGoals}–${m.awayGoals}${pens}`;
};

interface FixturesProps {
  edition: ChampionsEditionView;
  myEntryId: string | null;
  selectedId: string | null;
  onSelect: (matchId: string) => void;
}

const row = (selected: boolean) =>
  cn(
    "min-h-12 w-full rounded-xl px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-cup-main",
    selected
      ? "bg-cup-glow shadow-[inset_0_0_0_2px_rgb(var(--cup-main))]"
      : "bg-cup-paper shadow-[inset_0_0_0_1px_rgb(var(--cup-line))] hover:bg-cup-tint"
  );

export function ChampionsFixtures({ edition, myEntryId, selectedId, onSelect }: FixturesProps) {
  const byId = useMemo(() => new Map(edition.entries.map((e) => [e.id, e])), [edition.entries]);
  const rounds = useMemo(() => {
    const days = Math.max(0, ...edition.matches.map((m) => m.matchday ?? 0));
    return [
      ...Array.from({ length: days }, (_, i) => ({
        label: `Matchday ${i + 1}`,
        short: String(i + 1),
        matches: edition.matches.filter((m) => m.matchday === i + 1),
      })),
      ...knockoutRounds(edition).map((round) => ({
        label: ROUND_LABEL[round],
        short: ROUND_LABEL[round],
        matches: edition.knockouts.filter((m) => m.round === round),
      })),
    ].filter((r) => r.matches.length);
  }, [edition]);
  // Opens on the round of the match on show above.
  const [open, setOpen] = useState(() => rounds.find((r) => r.matches.some((m) => m.id === selectedId))?.label);
  const shown = rounds.find((r) => r.label === open) ?? rounds[0];
  if (!shown) return null;
  const { matches } = shown;
  const deadline = matches[0].playBy;

  const name = (id: string, m: ChampionsMatchView) => (
    <bdi
      className={cn(
        "truncate font-semibold",
        id === m.homeId ? "text-right" : "text-left",
        id === myEntryId ? "text-cup-main" : m.winnerId && m.winnerId !== id ? "text-cup-soft" : "text-cup-ink"
      )}
    >
      {byId.get(id)?.name}
    </bdi>
  );

  return (
    <div>
      <SectionHead title={shown.label} note={deadline && `Play by ${deadlineLabel(deadline)}`}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Round">
          {rounds.map((r) => (
            <Button
              key={r.label}
              variant="ghost"
              aria-pressed={r === shown}
              aria-label={r.label}
              onClick={() => setOpen(r.label)}
              className={cn(r === shown ? primaryButton : quietButton, "h-9 min-w-9 px-3")}
            >
              {r.short}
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
                  "min-w-12 rounded-md px-1.5 py-1 text-center font-mono text-sm font-bold tabular-nums",
                  m.status === "LIVE"
                    ? "bg-amber-300 text-[#04150c]"
                    : scoreOf(m)
                      ? "bg-cup-tint text-cup-ink"
                      : "font-normal text-cup-soft"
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
  W: { word: "Won", look: "bg-cup-main text-cup-on-main" },
  D: { word: "Drawn", look: "bg-cup-press text-cup-ink" },
  L: { word: "Lost", look: "bg-cup-tint text-cup-soft" },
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
                <bdi className="block truncate font-semibold text-cup-ink">{rival?.name}</bdi>
                <span className="block text-xs text-cup-soft">
                  {m.round === "LEAGUE" ? `Matchday ${m.matchday}` : ROUND_LABEL[m.round]},{" "}
                  <span className={cn("font-bold", atHome && "text-cup-main")}>{atHome ? "home" : "away"}</span>
                </span>
              </span>
              {scoreOf(m) && (
                <span className="shrink-0 font-mono text-base font-bold tabular-nums text-cup-ink">{scoreOf(m)}</span>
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

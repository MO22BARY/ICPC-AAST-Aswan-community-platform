// src/components/champions/ChampionsFixtures.tsx
"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { championsFormat } from "@/lib/champions-league";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { primaryButton, quietButton } from "./ChampionsRegistration";

export function ChampionsFixtures({
  edition,
  myEntryId,
}: {
  edition: ChampionsEditionView;
  myEntryId: string | null;
}) {
  const [day, setDay] = useState(1);
  const byId = useMemo(() => new Map(edition.entries.map((e) => [e.id, e])), [edition.entries]);
  const mine = edition.matches
    .filter((m) => m.homeId === myEntryId || m.awayId === myEntryId)
    .sort((a, b) => (a.matchday ?? 0) - (b.matchday ?? 0));
  const days = championsFormat(edition.players).matchesPerPlayer;

  return (
    <div className={cn("grid gap-10", mine.length > 0 && "lg:grid-cols-[1fr_320px]")}>
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-white">Fixtures</h2>
        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Matchday">
          <span className="mr-2 w-full text-sm text-slate-300 sm:w-auto">Matchday</span>
          {Array.from({ length: days }, (_, i) => i + 1).map((n) => (
            <Button
              key={n}
              variant="ghost"
              aria-pressed={n === day}
              onClick={() => setDay(n)}
              className={cn("h-9 w-9 px-0 font-mono", n === day ? primaryButton : quietButton, "px-0")}
            >
              {n}
            </Button>
          ))}
        </div>
        <ul className="mt-4">
          {edition.matches
            .filter((m) => m.matchday === day)
            .map((m) => (
              <li
                key={m.id}
                className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-white/10 py-2 text-sm"
              >
                {[m.homeId, m.awayId].map((id, side) => (
                  <React.Fragment key={id}>
                    {side === 1 && <span className="font-mono text-xs text-slate-400">v</span>}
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
              </li>
            ))}
        </ul>
      </div>

      {mine.length > 0 && (
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-white">Your matches</h2>
          <ol className="mt-3">
            {mine.map((m) => {
              const atHome = m.homeId === myEntryId;
              return (
                <li key={m.id} className="flex min-h-11 items-center gap-3 border-b border-white/10 py-2 text-sm">
                  <span className="w-5 font-mono text-slate-300">{m.matchday}</span>
                  <bdi className="min-w-0 flex-1 truncate text-left font-medium text-white">
                    {byId.get(atHome ? m.awayId : m.homeId)?.name}
                  </bdi>
                  <span className={cn("text-xs font-bold", atHome ? "text-sky-300" : "text-violet-300")}>
                    {atHome ? "Home" : "Away"}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}

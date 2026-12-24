// src/components/champions/ChampionsSeason.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { ChampionsBracket } from "./ChampionsBracket";
import { ChampionsFixtures, MyMatches } from "./ChampionsFixtures";
import { ChampionsMatchPanel } from "./ChampionsMatchPanel";
import { ConfirmButton, primaryButton, type RunAction } from "./ChampionsRegistration";

export interface SeasonProps {
  edition: ChampionsEditionView;
  myEntryId: string | null;
  canHost: boolean;
  clockOffset: number;
  busy: boolean;
  error: string | null;
  run: RunAction;
}

/** One match on show, and under it the list it was picked from. */
export function ChampionsMatches({ scope, ...props }: SeasonProps & { scope: "mine" | "fixtures" | "knockouts" }) {
  const { edition, myEntryId, canHost, busy, run } = props;
  const [picked, setPicked] = useState<string | null>(null);
  const isMine = (m: { homeId: string; awayId: string }) => m.homeId === myEntryId || m.awayId === myEntryId;
  const league = [...edition.matches].sort((a, b) => (a.matchday ?? 0) - (b.matchday ?? 0));
  const all =
    scope === "mine"
      ? [...league, ...edition.knockouts].filter(isMine)
      : scope === "fixtures"
        ? league
        : edition.knockouts;
  // What is being played comes first, then what is next, then the last result.
  const shown =
    all.find((m) => m.id === picked) ??
    all.find((m) => m.status === "LIVE") ??
    all.find((m) => m.status !== "FINISHED") ??
    all[all.length - 1];

  // A match watched live stays on show after the whistle, so its result is seen.
  const liveId = shown?.status === "LIVE" ? shown.id : null;
  useEffect(() => {
    if (liveId) setPicked(liveId);
  }, [liveId]);

  const panel = useRef<HTMLDivElement>(null);
  const select = (id: string) => {
    setPicked(id);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  };

  const left = edition.matches.filter((m) => m.status !== "FINISHED").length;
  const list = { edition, myEntryId, selectedId: shown?.id ?? null, onSelect: select };

  return (
    <div className="space-y-8">
      {shown && (
        <div ref={panel}>
          <ChampionsMatchPanel key={shown.id} match={shown} {...props} />
        </div>
      )}
      {scope === "mine" && <MyMatches {...list} />}
      {scope === "fixtures" && <ChampionsFixtures {...list} />}
      {scope === "knockouts" && (
        <>
          {edition.knockouts.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-slate-200">
                {left
                  ? `The bracket is drawn after the last ${left === 1 ? "league match" : `${left} league matches`}.`
                  : "The league phase is over. The bracket is next."}
              </p>
              {canHost && left === 0 && (
                <ConfirmButton
                  label="Draw the bracket"
                  confirmLabel="Close the table and draw"
                  disabled={busy}
                  className={primaryButton}
                  onConfirm={() => run({ action: "startKnockouts" })}
                />
              )}
            </div>
          )}
          <ChampionsBracket {...list} />
        </>
      )}
    </div>
  );
}

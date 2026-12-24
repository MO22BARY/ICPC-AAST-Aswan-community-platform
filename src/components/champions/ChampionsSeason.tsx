// src/components/champions/ChampionsSeason.tsx
"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { ChampionsBracket } from "./ChampionsBracket";
import { ChampionsFixtures, MyMatches } from "./ChampionsFixtures";
import { ChampionsMatchPanel } from "./ChampionsMatchPanel";
import { ChampionsTable } from "./ChampionsTable";
import { ChampionsTrophy } from "./ChampionsTrophy";
import { ConfirmButton, OpenEditionForm, primaryButton, quietButton, type RunAction } from "./ChampionsRegistration";

const LEVELS = [
  [800, 1000],
  [800, 1200],
  [1000, 1400],
  [1200, 1600],
  [1500, 2000],
] as const;
const ROUND_DAYS = [3, 5, 7, 14];

function Choice<T>({
  legend,
  options,
  chosen,
  label,
  onPick,
  disabled,
}: {
  legend: string;
  options: readonly T[];
  chosen: (option: T) => boolean;
  label: (option: T) => string;
  onPick: (option: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm text-slate-300">{legend}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={label(option)}
            type="button"
            variant="ghost"
            disabled={disabled}
            aria-pressed={chosen(option)}
            onClick={() => onPick(option)}
            className={cn("font-mono", chosen(option) ? primaryButton : quietButton)}
          >
            {label(option)}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

const levelLabel = ([min, max]: readonly [number, number]) => `${min}–${max}`;

export function PublishCalendarForm({ busy, run }: { busy: boolean; run: RunAction }) {
  const [roundDays, setRoundDays] = useState(7);
  const [level, setLevel] = useState<(typeof LEVELS)[number]>(LEVELS[1]);
  return (
    <div className="mb-10">
      <h2 className="text-lg font-bold text-white">Publish the calendar</h2>
      <Choice
        legend="Days to play each matchday"
        options={ROUND_DAYS}
        chosen={(d) => d === roundDays}
        label={String}
        onPick={setRoundDays}
      />
      <Choice
        legend="Problem rating"
        options={LEVELS}
        chosen={(l) => l === level}
        label={levelLabel}
        onPick={setLevel}
      />
      <Button
        className={cn(primaryButton, "mt-5")}
        disabled={busy}
        onClick={() => run({ action: "publishCalendar", roundDays, ratingMin: level[0], ratingMax: level[1] })}
      >
        Publish the calendar
      </Button>
    </div>
  );
}

/** Everything after the calendar is out: the match on show, the bracket, table and fixtures. */
export function ChampionsSeason({
  edition,
  myEntryId,
  canHost,
  clockOffset,
  busy,
  error,
  run,
}: {
  edition: ChampionsEditionView;
  myEntryId: string | null;
  canHost: boolean;
  clockOffset: number;
  busy: boolean;
  error: string | null;
  run: RunAction;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const all = [...[...edition.matches].sort((a, b) => (a.matchday ?? 0) - (b.matchday ?? 0)), ...edition.knockouts];
  const isMine = (m: (typeof all)[number]) => m.homeId === myEntryId || m.awayId === myEntryId;
  const final = edition.knockouts.find((m) => m.round === "FINAL");
  // Yours first, then whatever is being played, then the last result.
  const shown =
    all.find((m) => m.id === picked) ??
    all.find((m) => isMine(m) && m.status === "LIVE") ??
    all.find((m) => isMine(m) && m.status !== "FINISHED") ??
    all.find((m) => m.status === "LIVE") ??
    (final?.status === "FINISHED" ? final : undefined) ??
    all.find((m) => m.status !== "FINISHED") ??
    all[all.length - 1];

  // A match watched live stays on show after the whistle, so its result is seen.
  const liveId = shown?.status === "LIVE" ? shown.id : null;
  React.useEffect(() => {
    if (liveId) setPicked(liveId);
  }, [liveId]);

  const panel = React.useRef<HTMLDivElement>(null);
  const select = (id: string) => {
    setPicked(id);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  };

  const left = edition.matches.filter((m) => m.status !== "FINISHED").length;
  const champion = edition.entries.find((e) => e.id === final?.winnerId);
  const pickable = { edition, myEntryId, selectedId: shown?.id ?? null, onSelect: select };

  return (
    <div className="mb-10 space-y-10">
      {champion && (
        <div className="flex flex-col items-center gap-3 text-center">
          <ChampionsTrophy className="h-40 drop-shadow-[0_0_35px_rgba(125,170,255,0.6)]" />
          <p className="text-4xl font-extrabold text-white sm:text-5xl">
            <bdi>{champion.name}</bdi>
          </p>
          <p className="text-lg text-sky-200">Champion of {edition.title}</p>
        </div>
      )}
      {champion && canHost && <OpenEditionForm busy={busy} run={run} />}

      {shown && (
        <div ref={panel}>
          <ChampionsMatchPanel
            key={shown.id}
            edition={edition}
            match={shown}
            myEntryId={myEntryId}
            canHost={canHost}
            clockOffset={clockOffset}
            busy={busy}
            error={error}
            run={run}
          />
        </div>
      )}

      {edition.knockouts.length > 0 && <ChampionsBracket {...pickable} />}
      {canHost && edition.knockouts.length === 0 && (
        <div>
          <h2 className="text-lg font-bold text-white">Knockouts</h2>
          <p className="mb-3 mt-1 text-sm text-slate-300">
            {left
              ? `The bracket can be drawn after the last ${left === 1 ? "league match" : `${left} league matches`}.`
              : "The league phase is over."}
          </p>
          {left === 0 && (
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

      <div className="grid gap-10 lg:grid-cols-2">
        <ChampionsTable edition={edition} myEntryId={myEntryId} />
        <div className="space-y-10">
          <MyMatches {...pickable} />
          <ChampionsFixtures {...pickable} />
        </div>
      </div>

      {canHost && !champion && (
        <Choice
          legend="Problem rating of the matches still to start"
          options={LEVELS}
          chosen={([min, max]) => min === edition.ratingMin && max === edition.ratingMax}
          label={levelLabel}
          disabled={busy}
          onPick={([ratingMin, ratingMax]) => run({ action: "setLevel", ratingMin, ratingMax })}
        />
      )}
    </div>
  );
}

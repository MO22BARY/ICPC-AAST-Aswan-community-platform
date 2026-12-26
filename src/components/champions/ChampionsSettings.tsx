// src/components/champions/ChampionsSettings.tsx
// The host's form: pick how many play, and the league takes shape from the number.
"use client";

import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  bracketOptions,
  championsFormat,
  defaultSettings,
  matchOptions,
  MAX_PLAYERS,
  MIN_PLAYERS,
  sideNoun,
  TEAM_SIZE_OPTIONS,
  type ChampionsFormat,
  type LeagueSettings,
  CUP_NAME,
} from "@/lib/champions-league";
import type { EditionSettings } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { field, panel, primaryButton, quietButton, type RunAction } from "./ui";

export const LEVELS = [
  [800, 1000],
  [800, 1200],
  [1000, 1400],
  [1200, 1600],
  [1500, 2000],
] as const;

export function Choice<T>({
  legend,
  hint,
  options,
  chosen,
  label,
  onPick,
  disabled,
}: {
  legend: string;
  hint?: string;
  options: readonly T[];
  chosen: (option: T) => boolean;
  label: (option: T) => string;
  onPick: (option: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-cup-ink">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={label(option)}
            type="button"
            variant="ghost"
            disabled={disabled}
            aria-pressed={chosen(option)}
            onClick={() => onPick(option)}
            className={chosen(option) ? primaryButton : quietButton}
          >
            {label(option)}
          </Button>
        ))}
      </div>
      {hint && <p className="mt-2 text-sm text-cup-soft">{hint}</p>}
    </fieldset>
  );
}

const span = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`);

export function howOpponentsAreFound(f: ChampionsFormat): string {
  if (f.kind === "all") return "Everyone plays everyone once.";
  if (f.kind === "all-twice") return "Everyone plays everyone twice, home and away.";
  if (f.kind === "ring") return `${f.opponents} opponents, half at home, half away.`;
  return f.pots === 1
    ? "Two opponents, one at home, one away."
    : `Two opponents from each of ${f.pots} pots, one at home, one away.`;
}

/** Where every place in the table leads, one block per side. */
export function LeagueShape({ settings }: { settings: LeagueSettings }) {
  const f = championsFormat(settings);
  const routes = [
    { from: 1, to: f.directTo, name: f.directRound, bar: "bg-cup-main" },
    { from: f.directTo + 1, to: f.playoffTo, name: "Play-offs", bar: "bg-cup-seam" },
    { from: f.playoffTo + 1, to: f.players, name: "Out", bar: "bg-cup-press" },
  ].filter((r) => r.to >= r.from);
  return (
    <div>
      <div className="flex gap-2" aria-hidden="true">
        {routes.map((r) => (
          <div key={r.name} className="flex gap-1" style={{ flexGrow: r.to - r.from + 1 }}>
            {Array.from({ length: r.to - r.from + 1 }, (_, i) => (
              <span key={i} className={cn("h-2 flex-1 rounded-full", r.bar)} />
            ))}
          </div>
        ))}
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
        {routes.map((r) => (
          <div key={r.name} className="flex items-center gap-3">
            <span className={cn("h-8 w-1 rounded-full", r.bar)} aria-hidden="true" />
            <div>
              <dt className="font-mono text-sm font-bold text-cup-ink">{span(r.from, r.to)}</dt>
              <dd className="text-sm text-cup-soft">{r.name}</dd>
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The questions that belong together. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={cn(panel, "space-y-6 p-5 sm:p-6")}>
      <h3 className="font-bold text-cup-main">{title}</h3>
      {children}
    </section>
  );
}

const FRESH: Omit<EditionSettings, keyof LeagueSettings> = {
  title: `${CUP_NAME} 2027`,
  teamSize: 1,
  matchProblems: 3,
  matchMinutes: 45,
  roundDays: 7,
  ratingMin: 800,
  ratingMax: 1200,
};

export function ChampionsSettingsForm({
  current,
  joined = 0,
  busy,
  run,
}: {
  /** The open edition, when this changes one instead of opening it. */
  current?: EditionSettings;
  joined?: number;
  busy: boolean;
  run: RunAction;
}) {
  const [form, setForm] = useState<EditionSettings>(() => current ?? { ...FRESH, ...defaultSettings(18) });
  const [typed, setTyped] = useState(String(form.players));
  const set = (change: Partial<EditionSettings>) => setForm((f) => ({ ...f, ...change }));
  const least = Math.max(MIN_PLAYERS, joined);
  /** A new number means a new league, so the shape starts again from its default. */
  const setPlayers = (players: number) => {
    setTyped(String(players));
    if (players >= least && players <= MAX_PLAYERS) set(defaultSettings(players));
  };
  const format = championsFormat(form);
  const side = sideNoun(form.teamSize);
  // Once somebody joined, single players stay single players and teams stay teams.
  const sizes = TEAM_SIZE_OPTIONS.filter((n) => !current || !joined || (current.teamSize > 1) === (n > 1));
  const counted = Number(typed) === form.players;
  const changed = !current || (Object.keys(FRESH).concat("players", "matchesEach", "bracket", "playoffs") as (keyof EditionSettings)[])
    .some((key) => form[key] !== current[key]);

  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
      onSubmit={(e) => {
        e.preventDefault();
        const { title, teamSize, players, matchesEach, bracket, playoffs, matchProblems, matchMinutes, roundDays, ratingMin, ratingMax } = form;
        void run({
          action: current ? "configure" : "open",
          settings: { title, teamSize, players, matchesEach, bracket, playoffs, matchProblems, matchMinutes, roundDays, ratingMin, ratingMax },
        });
      }}
    >
      <div className="space-y-6">
        <Group title="Cup">
          <div>
            <label htmlFor="champions-title" className="text-sm font-semibold text-cup-ink">
              Name
            </label>
            <Input
              id="champions-title"
              value={form.title}
              minLength={3}
              maxLength={60}
              required
              onChange={(e) => set({ title: e.target.value })}
              className={cn("mt-2 max-w-md", field)}
            />
          </div>

          <Choice
            legend="Who plays"
            hint={form.teamSize > 1 ? "Captains create teams and invite with a link." : undefined}
            options={sizes}
            chosen={(n) => n === form.teamSize}
            label={(n) => (n === 1 ? "Single players" : `Teams of ${n}`)}
            onPick={(teamSize) => set({ teamSize })}
          />

          <div>
            <label htmlFor="champions-players" className="text-sm font-semibold text-cup-ink">
              {side === "team" ? "Teams" : "Players"}
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`One ${side} fewer`}
                disabled={form.players <= least}
                onClick={() => setPlayers(form.players - 1)}
                className="rounded-full bg-cup-tint text-cup-ink hover:bg-cup-press hover:text-cup-ink"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                id="champions-players"
                onFocus={(e) => e.target.select()}
                type="number"
                inputMode="numeric"
                min={least}
                max={MAX_PLAYERS}
                required
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  const n = Number(e.target.value);
                  if (Number.isInteger(n)) setPlayers(n);
                }}
                className={cn("w-20 text-center font-mono text-lg", field)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`One ${side} more`}
                disabled={form.players >= MAX_PLAYERS}
                onClick={() => setPlayers(form.players + 1)}
                className="rounded-full bg-cup-tint text-cup-ink hover:bg-cup-press hover:text-cup-ink"
              >
                <Plus className="h-4 w-4" />
              </Button>
              {joined >= MIN_PLAYERS && joined !== form.players && (
                <Button type="button" variant="ghost" className={quietButton} onClick={() => setPlayers(joined)}>
                  Use {joined} joined
                </Button>
              )}
            </div>
            <p className="mt-2 text-sm text-cup-soft">
              {least} to {MAX_PLAYERS}
            </p>
          </div>
        </Group>

        <Group title="League">

          <Choice
            legend={`Matches per ${side}`}
            hint={howOpponentsAreFound(format)}
            options={matchOptions(form.players)}
            chosen={(n) => n === form.matchesEach}
            label={String}
            onPick={(matchesEach) => set({ matchesEach })}
          />
          <Choice
            legend="Knockouts"
            hint={form.playoffs ? `Top ${format.directTo} go straight through. Places ${format.directTo + 1}–${format.playoffTo} meet in the play-offs.` : undefined}
            options={bracketOptions(form.players)}
            chosen={(o) => o.bracket === form.bracket && o.playoffs === form.playoffs}
            label={(o) => {
              const f = championsFormat({ ...form, ...o });
              return `${f.directRound}${o.playoffs ? " + play-offs" : ""}: top ${f.playoffTo}`;
            }}
            onPick={(o) => set(o)}
          />
          <Choice
            legend="Days per round"
            options={[1, 3, 5, 7, 14]}
            chosen={(n) => n === form.roundDays}
            label={String}
            onPick={(roundDays) => set({ roundDays })}
          />
        </Group>

        <Group title="Match">
          <Choice
            legend="Problems"
            options={[1, 2, 3, 4, 5]}
            chosen={(n) => n === form.matchProblems}
            label={String}
            onPick={(matchProblems) => set({ matchProblems })}
          />
          <Choice
            legend="Time"
            options={[20, 30, 45, 60, 90, 120]}
            chosen={(n) => n === form.matchMinutes}
            label={(n) => `${n} min`}
            onPick={(matchMinutes) => set({ matchMinutes })}
          />
          <Choice
            legend="Rating"
            options={LEVELS}
            chosen={([min, max]) => min === form.ratingMin && max === form.ratingMax}
            label={([min, max]) => span(min, max)}
            onPick={([ratingMin, ratingMax]) => set({ ratingMin, ratingMax })}
          />
        </Group>
      </div>

      <div className={cn(panel, "self-start p-6 lg:sticky lg:top-6")}>
        <h3 className="font-bold text-cup-ink">Summary</h3>
        <p className="mb-5 mt-1 text-sm text-cup-soft" aria-live="polite">
          {form.players} {side}s, {format.totalMatches} league matches
        </p>
        <LeagueShape settings={form} />
        <Button type="submit" disabled={busy || !counted || !changed} className={cn("mt-6 w-full", primaryButton)}>
          {current ? "Save changes" : "Open registration"}
        </Button>
        {!counted && (
          <p className="mt-2 text-sm text-cup-gold">
            Choose {least} to {MAX_PLAYERS} {side}s.
          </p>
        )}
      </div>
    </form>
  );
}

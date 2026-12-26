// src/components/champions/ChampionsRules.tsx
"use client";

import React from "react";
import { championsFormat, sideNoun } from "@/lib/champions-league";
import { MAX_PENALTIES, PERIOD_LABEL, periodRules, walkoverGoals } from "@/lib/champions-match";
import type { EditionSettings } from "@/lib/champions-store";
import { howOpponentsAreFound, LeagueShape } from "./ChampionsSettings";

export function ChampionsRules({ settings }: { settings: EditionSettings }) {
  const f = championsFormat(settings);
  const problems = settings.matchProblems === 1 ? "1 Codeforces problem" : `${settings.matchProblems} Codeforces problems`;
  const side = sideNoun(settings.teamSize);
  const rules = [
    ...(settings.teamSize > 1
      ? [["Teams", `${settings.teamSize} players. A solve by any member counts for the team`]]
      : []),
    ["Match", `${problems}, ${settings.matchMinutes} minutes`],
    ["Goal", "Solve a problem before your opponent"],
    ["Points", "Win 3, draw 1, loss 0"],
    ["Home side", "Picks the topic"],
    ["Knockouts", "One match, winner goes through"],
    ["No-show", `${walkoverGoals(settings.matchProblems)}–0 to the other ${side}`],
    ["Knockout ends level", `${PERIOD_LABEL.EXTRA}: one problem, ${periodRules("EXTRA", settings).minutes} minutes`],
    [PERIOD_LABEL.PENALTIES, `One easy problem at a time, first to solve wins, up to ${MAX_PENALTIES}`],
  ];
  return (
    <div className="space-y-10">
      <div>
        <h2 className="text-lg font-bold text-white">The league</h2>
        <p className="mb-5 mt-1 text-sm text-zinc-300">
          {f.players} {side}s, {f.matchesEach} matches each, {f.totalMatches} in total. {howOpponentsAreFound(f)}
        </p>
        <LeagueShape settings={settings} />
      </div>
      <div>
        <h2 className="text-lg font-bold text-white">The match</h2>
        <dl className="mt-3 grid gap-x-10 sm:grid-cols-2">
          {rules.map(([name, rule]) => (
            <div key={name} className="flex justify-between gap-4 border-b border-white/10 py-2.5 text-sm">
              <dt className="text-zinc-300">{name}</dt>
              <dd className="text-right font-medium text-white">{rule}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

// src/components/champions/ChampionsRules.tsx
"use client";

import React from "react";
import { championsFormat, sideNoun } from "@/lib/champions-league";
import { MAX_PENALTIES, periodRules, walkoverGoals } from "@/lib/champions-match";
import type { EditionSettings } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { howOpponentsAreFound, LeagueShape } from "./ChampionsSettings";
import { panel, SectionHead } from "./ui";

function RuleList({ title, rules }: { title: string; rules: string[][] }) {
  return (
    <section className={cn(panel, "p-5 sm:p-6")}>
      <h3 className="font-bold text-cup-main">{title}</h3>
      <dl className="mt-3 divide-y divide-cup-line text-sm">
        {rules.map(([name, rule]) => (
          <div key={name} className="flex justify-between gap-6 py-3">
            <dt className="shrink-0 text-cup-soft">{name}</dt>
            <dd className="text-right font-semibold text-cup-ink">{rule}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ChampionsRules({ settings }: { settings: EditionSettings }) {
  const f = championsFormat(settings);
  const side = sideNoun(settings.teamSize);
  const match = [
    ...(settings.teamSize > 1 ? [["Team", `${settings.teamSize} players, any solve counts`]] : []),
    ["Problems", `${settings.matchProblems} from Codeforces`],
    ["Time", `${settings.matchMinutes} minutes`],
    ["Goal", "Solve a problem first"],
    ["Topic", `The home ${side} picks`],
    ["No-show", `Lose ${walkoverGoals(settings.matchProblems)}–0`],
  ];
  const knockouts = [
    ["Each round", "One match, winner goes on"],
    ["Level", `One extra problem, ${periodRules("EXTRA", settings).minutes} minutes`],
    ["Still level", `Up to ${MAX_PENALTIES} easy problems, first solve wins`],
    ["Nobody solves", "Better league place goes on"],
  ];
  return (
    <div className="space-y-6">
      <SectionHead title="How it works" note={`${f.players} ${side}s, ${f.totalMatches} league matches, then knockouts.`} />
      <section className={cn(panel, "p-5 sm:p-6")}>
        <h3 className="font-bold text-cup-main">League</h3>
        <p className="mb-6 mt-1 text-sm text-cup-soft">
          {f.matchesEach} matches each. {howOpponentsAreFound(f)} Win 3 points, draw 1.
        </p>
        <LeagueShape settings={settings} />
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <RuleList title="Match" rules={match} />
        <RuleList title="Knockouts" rules={knockouts} />
      </div>
      {/* The recording's licence asks for this. */}
      <p className="text-xs text-cup-soft">
        Music: Handel, Zadok the Priest, by St Matthew&apos;s Concert Choir, conducted by Damien Giromella.{" "}
        <a href="https://archive.org/details/QueenElizabethIIDiamondJubileeCoronationConcert" target="_blank" rel="noopener noreferrer" className="cf-nav-tab underline">
          Recording
        </a>
        ,{" "}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer" className="cf-nav-tab underline">
          CC BY 3.0
        </a>
        , shortened.
      </p>
    </div>
  );
}

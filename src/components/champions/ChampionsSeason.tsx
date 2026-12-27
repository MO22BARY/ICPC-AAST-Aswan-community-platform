// src/components/champions/ChampionsSeason.tsx
// The cup while it is being played: its first page, every match, and the standings.
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { leagueTable, ROUND_LABEL } from "@/lib/champions-match";
import type { ChampionsEditionView, ChampionsMatchView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { ChampionsBracket } from "./ChampionsBracket";
import { ChampionsFixtures, MyMatches } from "./ChampionsFixtures";
import { ChampionsMatchPanel } from "./ChampionsMatchPanel";
import { ChampionsTable } from "./ChampionsTable";
import { ChampionsTrophy } from "./ChampionsTrophy";
import { ConfirmButton, goldButton, panel, primaryButton, quietButton, SectionHead, type RunAction } from "./ui";

export interface SeasonProps {
  edition: ChampionsEditionView;
  myEntryId: string | null;
  canHost: boolean;
  clockOffset: number;
  busy: boolean;
  error: string | null;
  run: RunAction;
}

const inOrder = (edition: ChampionsEditionView) => [
  ...[...edition.matches].sort((a, b) => (a.matchday ?? 0) - (b.matchday ?? 0)),
  ...edition.knockouts,
];

/** The match on show out of a list: what is being played, then what is next, then the last result. */
function useShown(all: ChampionsMatchView[]) {
  const [picked, setPicked] = useState<string | null>(null);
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

  const ticket = useRef<HTMLDivElement>(null);
  const select = (id: string) => {
    setPicked(id);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ticket.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  };
  return { shown, select, ticket };
}

/** The first page: the winner, the match to play, and where everybody stands. */
export function ChampionsHome({
  onStandings,
  onLift,
  ...props
}: SeasonProps & { onStandings: () => void; onLift: () => void }) {
  const { edition, myEntryId, canHost, busy, run } = props;
  const all = inOrder(edition);
  const mine = all.filter((m) => m.homeId === myEntryId || m.awayId === myEntryId);
  const { shown, select, ticket } = useShown(mine.length ? mine : all);
  const names = new Map(edition.entries.map((e) => [e.id, e.name]));
  const table = useMemo(() => leagueTable(edition.entries, edition.matches), [edition]);
  const final = edition.knockouts.find((m) => m.round === "FINAL" && m.status === "FINISHED");
  const leagueOver = !edition.knockouts.length && edition.matches.every((m) => m.status === "FINISHED");

  // The best four, and the visitor's own line when it is further down.
  const top = table.filter((row) => row.rank <= 4 || row.id === myEntryId);
  // The round being played, or the one before it when the ticket already shows all of it.
  const lastRound = (list: ChampionsMatchView[]) => list.filter((m) => m.round === list[list.length - 1].round);
  const current = lastRound(edition.knockouts);
  const earlier = edition.knockouts.filter((m) => !current.includes(m));
  const round = current.length === 1 && current[0].id === shown?.id && earlier.length ? lastRound(earlier) : current;

  return (
    <div className="space-y-6">
      {final?.winnerId && (
        <section className={cn(panel, "flex flex-wrap items-center gap-x-8 gap-y-5 p-6 sm:p-8")}>
          <ChampionsTrophy className="h-28 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-cup-gold">Champion</p>
            <h2 className="mt-1 break-words text-3xl font-extrabold leading-tight text-cup-ink sm:text-5xl">
              <bdi>{names.get(final.winnerId)}</bdi>
            </h2>
          </div>
          <Button onClick={onLift} className={cn(goldButton, "h-12 px-7 text-base")}>
            <Trophy className="h-4 w-4" /> Lift the cup
          </Button>
        </section>
      )}
      {canHost && leagueOver && (
        <section className={cn(panel, "p-5 sm:p-6")}>
          <SectionHead title="The league is over" note="The knockouts are next.">
            <ConfirmButton
              label="Draw the bracket"
              confirmLabel="Close the league"
              disabled={busy}
              className={primaryButton}
              onConfirm={() => run({ action: "startKnockouts" })}
            />
          </SectionHead>
        </section>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {shown && (
            <div ref={ticket}>
              <ChampionsMatchPanel key={shown.id} match={shown} {...props} />
            </div>
          )}
          {mine.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-bold text-cup-ink">
                {edition.teamSize > 1 ? "Your team's matches" : "Your matches"}
              </h2>
              <MyMatches edition={edition} myEntryId={myEntryId} selectedId={shown?.id ?? null} onSelect={select} />
            </section>
          )}
        </div>

        <section className={cn(panel, "p-5 sm:p-6")}>
          <h2 className="text-lg font-bold text-cup-ink">
            {round.length ? ROUND_LABEL[round[0].round] : "Top of the table"}
          </h2>
          <ol className="mt-3 divide-y divide-cup-line text-sm">
            {round.length
              ? round.map((m) => (
                  <li key={m.id} className="space-y-1 py-3">
                    {[
                      { id: m.homeId, goals: m.homeGoals, pens: m.homePens },
                      { id: m.awayId, goals: m.awayGoals, pens: m.awayPens },
                    ].map(({ id, goals, pens }) => (
                      <p key={id} className="flex items-center gap-3">
                        <bdi
                          className={cn(
                            "min-w-0 flex-1 truncate text-left font-semibold",
                            id === myEntryId ? "text-cup-main" : m.winnerId && m.winnerId !== id ? "text-cup-soft" : "text-cup-ink"
                          )}
                        >
                          {names.get(id)}
                        </bdi>
                        {(m.status !== "SCHEDULED" || m.period !== "NORMAL") && (
                          <span className="font-mono font-bold text-cup-ink">
                            {goals}
                            {m.homePens + m.awayPens > 0 && (
                              <span className="ml-1 font-normal text-cup-soft">({pens})</span>
                            )}
                          </span>
                        )}
                      </p>
                    ))}
                  </li>
                ))
              : top.map((row) => (
                  <li key={row.id} className="flex items-center gap-3 py-3">
                    <span className="w-5 text-right font-mono text-cup-soft">{row.rank}</span>
                    <bdi
                      className={cn(
                        "min-w-0 flex-1 truncate text-left font-semibold",
                        row.id === myEntryId ? "text-cup-main" : "text-cup-ink"
                      )}
                    >
                      {names.get(row.id)}
                    </bdi>
                    <span className="font-mono font-bold text-cup-ink">
                      {row.points}
                      <span className="sr-only"> points</span>
                    </span>
                  </li>
                ))}
          </ol>
          <Button variant="ghost" className={cn(quietButton, "mt-4 w-full")} onClick={onStandings}>
            {round.length ? "See the bracket" : "Full table"}
          </Button>
        </section>
      </div>
    </div>
  );
}

/** Every match of the cup, round by round, with the picked one on top. */
export function ChampionsMatches(props: SeasonProps) {
  const { edition, myEntryId } = props;
  const { shown, select, ticket } = useShown(inOrder(edition));
  return (
    <div className="space-y-8">
      {shown && (
        <div ref={ticket}>
          <ChampionsMatchPanel key={shown.id} match={shown} {...props} />
        </div>
      )}
      <ChampionsFixtures edition={edition} myEntryId={myEntryId} selectedId={shown?.id ?? null} onSelect={select} />
    </div>
  );
}

/** The league table and the bracket it leads to. */
export function ChampionsStandings(props: SeasonProps) {
  const { edition, myEntryId } = props;
  const [part, setPart] = useState<"table" | "bracket">(edition.knockouts.length ? "bracket" : "table");
  const { shown, select, ticket } = useShown(edition.knockouts);
  const left = edition.matches.filter((m) => m.status !== "FINISHED").length;
  const total = edition.matches.length;
  return (
    <div className="space-y-6">
      <SectionHead
        title={part === "table" ? "League table" : "Knockouts"}
        note={
          part === "table"
            ? `${total - left} of ${total} matches played`
            : edition.knockouts.length
              ? undefined
              : left
                ? `${left} league match${left === 1 ? "" : "es"} to go`
                : "The league is over"
        }
      >
        <div className="flex gap-1 rounded-full bg-cup-tint p-1" role="group" aria-label="Standings">
          {(["table", "bracket"] as const).map((name) => (
            <Button
              key={name}
              variant="ghost"
              aria-pressed={part === name}
              onClick={() => setPart(name)}
              className={cn(part === name ? primaryButton : quietButton, "h-9 px-5")}
            >
              {name === "table" ? "Table" : "Knockouts"}
            </Button>
          ))}
        </div>
      </SectionHead>
      {part === "table" ? (
        <ChampionsTable edition={edition} myEntryId={myEntryId} />
      ) : (
        <>
          {shown && (
            <div ref={ticket}>
              <ChampionsMatchPanel key={shown.id} match={shown} {...props} />
            </div>
          )}
          <div className={cn(panel, "p-4 sm:p-6")}>
            <ChampionsBracket edition={edition} myEntryId={myEntryId} selectedId={shown?.id ?? null} onSelect={select} />
          </div>
        </>
      )}
    </div>
  );
}

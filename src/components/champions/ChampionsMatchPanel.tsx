// src/components/champions/ChampionsMatchPanel.tsx
"use client";

import React, { useEffect, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PERIOD_LABEL, periodRules, ROUND_LABEL, walkoverGoals } from "@/lib/champions-match";
import type { ChampionsEditionView, ChampionsEntryView, ChampionsMatchView } from "@/lib/champions-store";
import { DUEL_TOPIC_TAGS } from "@/lib/duels";
import { cn } from "@/lib/utils";
import { deadlineLabel } from "./ChampionsFixtures";
import { ConfirmButton, primaryButton, quietButton, Tag, type RunAction } from "./ui";

const time = (at: Date | string) => new Date(at).getTime();

/** How a result was reached, when it was not simply played out. */
const DECISION: Partial<Record<NonNullable<ChampionsMatchView["decidedBy"]>, string>> = {
  EXTRA: `Won in the ${PERIOD_LABEL.EXTRA.toLowerCase()}`,
  PENALTIES: `Won in ${PERIOD_LABEL.PENALTIES.toLowerCase()}`,
  RANK: "Still level. The better league place goes through.",
  WALKOVER: "No-show",
  VOID: "Nobody played. A loss for both.",
};

/** Codeforces is asked every few seconds; past this, the score on screen is old. */
const STALE_MS = 90_000;

function useClock(offsetMs: number, running: boolean) {
  const [now, setNow] = useState(() => Date.now() + offsetMs);
  useEffect(() => {
    setNow(Date.now() + offsetMs);
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now() + offsetMs), 1_000);
    return () => window.clearInterval(timer);
  }, [offsetMs, running]);
  return now;
}

export function ChampionsMatchPanel({
  edition,
  match,
  myEntryId,
  canHost,
  clockOffset,
  busy,
  error,
  run,
}: {
  edition: ChampionsEditionView;
  match: ChampionsMatchView;
  myEntryId: string | null;
  canHost: boolean;
  /** Server clock minus this browser's. */
  clockOffset: number;
  busy: boolean;
  /** Why the last press was refused; the page header is out of sight down here. */
  error: string | null;
  run: RunAction;
}) {
  const live = match.status === "LIVE";
  const finished = match.status === "FINISHED";
  const now = useClock(clockOffset, live);
  const [topic, setTopic] = useState(match.topic ?? "");
  useEffect(() => setTopic(match.topic ?? ""), [match.id, match.topic]);

  const home = edition.entries.find((e) => e.id === match.homeId);
  const away = edition.entries.find((e) => e.id === match.awayId);
  if (!home || !away) return null;

  const rules = periodRules(match.period, edition);
  const mySide = myEntryId === home.id ? "home" : myEntryId === away.id ? "away" : null;
  const rival = mySide === "home" ? away : home;
  const iAmReady = mySide === "home" ? match.homeReady : match.awayReady;
  const rivalReady = mySide === "home" ? match.awayReady : match.homeReady;
  const begun = match.status !== "SCHEDULED" || match.period !== "NORMAL";
  const left = live && match.endsAt ? Math.max(0, Math.ceil((time(match.endsAt) - now) / 1000)) : 0;
  const heard = Math.max(match.checkedAt ? time(match.checkedAt) : 0, match.startedAt ? time(match.startedAt) : 0);
  // The last whistle waits a moment for Codeforces, even when nothing is left to solve.
  const allSolved = live && match.problems.length > 0 && match.problems.every((p) => p.scorerId);
  const picksTopic = mySide === "home" && !iAmReady && match.period === "NORMAL";
  const walkover = `${walkoverGoals(edition.matchProblems)}–0`;

  const player = (entry: ChampionsEntryView, side: "Home" | "Away") => (
    <div className={cn("min-w-0", side === "Home" ? "text-right" : "text-left")}>
      <bdi
        className={cn(
          "block break-words text-lg font-extrabold leading-tight sm:text-3xl",
          finished && match.winnerId && match.winnerId !== entry.id
            ? "text-cup-soft"
            : entry.id === myEntryId
              ? "text-cup-main"
              : "text-cup-ink"
        )}
      >
        {entry.name}
      </bdi>
      {entry.members.length > 0 && (
        <bdi className="mt-1 block break-words text-xs text-cup-soft">
          {entry.members.map((m) => m.name).join(", ")}
        </bdi>
      )}
      <span className={cn("mt-1 block text-xs font-bold", side === "Home" ? "text-cup-main" : "text-cup-soft")}>
        {side}
      </span>
    </div>
  );

  /** What can still be done here; without it the ticket has no stub. */
  const canAct = match.status === "SCHEDULED" && Boolean(mySide || match.homeReady || match.awayReady);
  const hasStub = canAct || canHost || Boolean(error);

  return (
    <section
      aria-label={`${home.name} against ${away.name}`}
      className="drop-shadow-[0_14px_16px_rgba(20,50,60,0.16)]"
    >
      <div className={cn("bg-cup-paper px-4 py-6 sm:px-8 sm:py-8", hasStub ? "cup-ticket-top rounded-t-2xl" : "rounded-2xl")}>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {live && <Tag tone="live">Live</Tag>}
          <Tag>{match.round === "LEAGUE" ? `Matchday ${match.matchday}` : ROUND_LABEL[match.round]}</Tag>
          {match.topic && <Tag>{match.topic}</Tag>}
          {match.status === "SCHEDULED" && match.period === "NORMAL" && match.playBy && (
            <span className="text-sm font-semibold text-cup-gold">Play by {deadlineLabel(match.playBy)}</span>
          )}
        </div>

        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-10">
          {player(home, "Home")}
          <div className="text-center" aria-live="polite">
            {begun ? (
              <p className="whitespace-nowrap font-mono text-4xl font-bold tabular-nums text-cup-ink sm:text-6xl">
                {match.homeGoals}–{match.awayGoals}
              </p>
            ) : (
              <p className="font-mono text-2xl text-cup-soft">vs</p>
            )}
            {match.homePens + match.awayPens > 0 && (
              <p className="mt-1 whitespace-nowrap font-mono text-sm text-cup-soft">
                ({match.homePens}–{match.awayPens})
              </p>
            )}
          </div>
          {player(away, "Away")}
        </div>

        {live && (
          <p className="mt-5 text-center text-sm text-cup-gold">
            {allSolved ? (
              "All solved. Confirming the result."
            ) : left > 0 ? (
              <>
                {match.period !== "NORMAL" && <span className="mb-1 block font-bold">{PERIOD_LABEL[match.period]}</span>}
                <span className="font-mono text-3xl font-bold tabular-nums">
                  {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                </span>
              </>
            ) : (
              "Time is up. Checking the last submissions."
            )}
          </p>
        )}
        {live && now - heard > STALE_MS && (
          <p className="mt-1 text-center text-sm text-cup-soft">Codeforces is slow. Every solve still counts.</p>
        )}
        {finished && (
          <p className="mt-4 text-center text-sm text-cup-soft">
            {(match.decidedBy && DECISION[match.decidedBy]) ?? "Full time"}
          </p>
        )}

        {match.problems.length > 0 && (
          <ol className="mx-auto mt-6 max-w-2xl space-y-2">
            {match.problems.map((p) => {
              const solved = (id: string) => (
                <span
                  className={cn(
                    "flex w-16 items-center gap-1 text-xs font-bold sm:w-24",
                    id === home.id ? "justify-end text-cup-main" : "justify-start text-cup-ink"
                  )}
                >
                  {p.scorerId === id && (
                    <>
                      <Check aria-hidden="true" className="h-4 w-4" /> Solved
                    </>
                  )}
                </span>
              );
              return (
                <li
                  key={p.id}
                  className={cn(
                    "flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 text-sm",
                    p.scorerId === home.id ? "bg-cup-glow" : p.scorerId ? "bg-cup-press" : "bg-cup-tint"
                  )}
                >
                  {solved(home.id)}
                  <span className="min-w-0 flex-1 text-center">
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="cf-nav-tab font-semibold text-cup-ink underline decoration-cup-soft/50 underline-offset-4 hover:decoration-cup-ink"
                    >
                      {p.name}
                    </a>
                    <span className="mt-0.5 block text-xs text-cup-soft">
                      {p.period !== "NORMAL" && `${PERIOD_LABEL[p.period]} `}
                      <span className="font-mono">{p.rating}</span>
                    </span>
                  </span>
                  {solved(away.id)}
                </li>
              );
            })}
          </ol>
        )}

        {match.status === "SCHEDULED" && match.period !== "NORMAL" && (
          <p className="mt-5 text-center text-sm font-semibold text-cup-ink">
            {match.period === "EXTRA"
              ? "Level. One extra problem: first to solve it wins."
              : "Still level. One easy problem: first to solve it wins."}
          </p>
        )}
      </div>

      {hasStub && (
        <div className="cup-ticket-stub relative rounded-b-2xl bg-cup-paper px-4 py-5 text-sm sm:px-8">
          <span aria-hidden="true" className="absolute inset-x-4 top-0 border-t-2 border-dashed border-cup-line" />
          {canAct && !mySide && (
            <p className="text-center font-semibold text-cup-ink">
              <bdi>{(match.homeReady ? home : away).name}</bdi> is ready
            </p>
          )}
          {canAct && mySide && (
            <>
              {picksTopic && (
                <fieldset className="mb-5">
                  <legend className="mb-3 font-bold text-cup-ink">
                    {home.members.length ? "Pick your team's topic" : "Pick your topic"}
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {DUEL_TOPIC_TAGS.map((tag) => (
                      <Button
                        key={tag}
                        type="button"
                        variant="ghost"
                        aria-pressed={topic === tag}
                        onClick={() => setTopic(tag)}
                        className={topic === tag ? primaryButton : quietButton}
                      >
                        {tag}
                      </Button>
                    ))}
                  </div>
                </fieldset>
              )}
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
                <div className="min-w-0">
                  <p className="text-base font-bold text-cup-ink">
                    {iAmReady && rivalReady ? (
                      "Picking the problems"
                    ) : iAmReady ? (
                      <>
                        Waiting for <bdi>{rival.name}</bdi>
                      </>
                    ) : rivalReady ? (
                      <>
                        <bdi>{rival.name}</bdi> is ready
                      </>
                    ) : (
                      "Starts when both are ready"
                    )}
                  </p>
                  <p className="mt-0.5 text-cup-soft">
                    {rules.problems} problem{rules.problems === 1 ? "" : "s"}, {rules.minutes} minutes
                  </p>
                </div>
                {iAmReady ? (
                  <Button
                    variant="ghost"
                    className={cn(quietButton, "h-11 px-6")}
                    disabled={busy || rivalReady}
                    onClick={() => run({ action: "ready", matchId: match.id, ready: false })}
                  >
                    Not ready
                  </Button>
                ) : (
                  <Button
                    className={cn(primaryButton, "h-12 w-full px-10 text-base sm:w-auto")}
                    disabled={busy || (mySide === "home" && !topic)}
                    onClick={() =>
                      run({
                        action: "ready",
                        matchId: match.id,
                        ready: true,
                        ...(mySide === "home" ? { topic } : {}),
                      })
                    }
                  >
                    {busy ? "One moment" : "Ready"}
                  </Button>
                )}
              </div>
            </>
          )}

          {error && (
            <p className="mt-4 rounded-lg bg-red-500/15 px-4 py-2 text-center text-cup-ink">{error}</p>
          )}

          {canHost && (
            <details className={cn("group text-cup-soft", canAct && "mt-4")}>
              <summary className="mx-auto flex h-9 w-fit cursor-pointer list-none items-center gap-1 rounded-full px-3 font-semibold text-cup-soft outline-none hover:text-cup-ink focus-visible:ring-2 focus-visible:ring-cup-main [&::-webkit-details-marker]:hidden">
                Host tools
                <ChevronDown aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-180" />
              </summary>
              <div key={match.id} className="mt-3 flex flex-wrap justify-center gap-2">
                {!finished && (
                  <>
                    {[home, away].map((winner) => (
                      <ConfirmButton
                        key={winner.id}
                        label={`${winner.name} wins ${walkover}`}
                        confirmLabel={`Confirm ${walkover}`}
                        disabled={busy}
                        onConfirm={() => run({ action: "award", matchId: match.id, winnerId: winner.id })}
                      />
                    ))}
                    {match.round === "LEAGUE" && (
                      <ConfirmButton
                        label="Neither played"
                        confirmLabel="Loss for both"
                        disabled={busy}
                        onConfirm={() => run({ action: "award", matchId: match.id, winnerId: null })}
                      />
                    )}
                  </>
                )}
                {begun && (
                  <ConfirmButton
                    label="Replay"
                    confirmLabel="Erase this result"
                    disabled={busy}
                    onConfirm={() => run({ action: "replay", matchId: match.id })}
                  />
                )}
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

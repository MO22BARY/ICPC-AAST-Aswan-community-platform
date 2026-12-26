// src/components/champions/ChampionsMatchPanel.tsx
"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { PERIOD_LABEL, periodRules, ROUND_LABEL, walkoverGoals } from "@/lib/champions-match";
import type { ChampionsEditionView, ChampionsEntryView, ChampionsMatchView } from "@/lib/champions-store";
import { DUEL_TOPIC_TAGS } from "@/lib/duels";
import { cn } from "@/lib/utils";
import { deadlineLabel } from "./ChampionsFixtures";
import { ConfirmButton, primaryButton, quietButton, type RunAction } from "./ChampionsRegistration";

const time = (at: Date | string) => new Date(at).getTime();

/** How a result was reached, when it was not simply played out. */
const DECISION: Partial<Record<NonNullable<ChampionsMatchView["decidedBy"]>, string>> = {
  EXTRA: "After extra time",
  RANK: "No penalty was solved. The better league place goes through.",
  WALKOVER: "Walkover",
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
  const kickOffs = new Map(match.problems.map((p) => [p.period, 0]));

  const player = (entry: ChampionsEntryView, side: "Home" | "Away") => (
    <div className={cn("min-w-0", side === "Home" ? "text-right" : "text-left")}>
      <bdi
        className={cn(
          "block break-words text-lg font-extrabold leading-tight sm:text-3xl",
          entry.id === myEntryId ? "text-emerald-200" : "text-white"
        )}
      >
        {entry.name}
      </bdi>
      {entry.members.length > 0 && (
        <bdi className="mt-1 block break-words text-xs text-zinc-300">
          {entry.members.map((m) => m.name).join(", ")}
        </bdi>
      )}
      <span className={cn("text-sm font-bold", side === "Home" ? "text-emerald-300" : "text-zinc-200")}>{side}</span>
    </div>
  );

  return (
    <section aria-label={`${home.name} against ${away.name}`} className="rounded-2xl bg-white/[0.07] px-4 py-6 sm:px-8">
      <p className="text-center text-sm text-zinc-300">
        {match.round === "LEAGUE" ? `Matchday ${match.matchday}` : ROUND_LABEL[match.round]}
        {match.topic && <span>, topic: {match.topic}</span>}
      </p>

      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-8">
        {player(home, "Home")}
        <div className="text-center" aria-live="polite">
          {begun ? (
            <p className="whitespace-nowrap font-mono text-4xl font-bold text-white sm:text-6xl">
              {match.homeGoals}–{match.awayGoals}
            </p>
          ) : (
            <p className="font-mono text-2xl text-zinc-300">v</p>
          )}
          {match.homePens + match.awayPens > 0 && (
            <p className="mt-1 font-mono text-sm text-zinc-200">
              {PERIOD_LABEL.PENALTIES} {match.homePens}–{match.awayPens}
            </p>
          )}
        </div>
        {player(away, "Away")}
      </div>

      {live && (
        <p className="mt-4 text-center text-sm text-amber-200">
          {left > 0 ? (
            <>
              {PERIOD_LABEL[match.period]}{" "}
              <span className="ml-1 font-mono text-xl font-bold tabular-nums">
                {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
              </span>
            </>
          ) : (
            "Time is up. Waiting for the last verdicts."
          )}
        </p>
      )}
      {live && now - heard > STALE_MS && (
        <p className="mt-1 text-center text-sm text-zinc-300">
          Codeforces is slow to answer. Every solve still counts by its Codeforces time.
        </p>
      )}
      {match.status === "FINISHED" && (
        <p className="mt-3 text-center text-sm text-zinc-200">
          {match.decidedBy === "PENALTIES" ? (
            <>
              <bdi>{(match.winnerId === home.id ? home : away).name}</bdi> wins on penalties
            </>
          ) : (
            (match.decidedBy && DECISION[match.decidedBy]) ?? "Full time"
          )}
        </p>
      )}

      {match.problems.length > 0 && (
        <ol className="mx-auto mt-6 max-w-2xl">
          {match.problems.map((p) => {
            const no = (kickOffs.get(p.period) ?? 0) + 1;
            kickOffs.set(p.period, no);
            const goal = (id: string) => (
              <span
                className={cn(
                  "w-20 truncate text-xs font-bold sm:w-32",
                  id === home.id ? "text-right text-emerald-300" : "text-left text-zinc-200"
                )}
              >
                {p.scorerId === id && (p.period === "PENALTIES" ? "Scored" : "Goal")}
              </span>
            );
            return (
              <li key={p.id} className="flex min-h-12 items-center gap-3 border-t border-white/10 py-2 text-sm">
                {goal(home.id)}
                <span className="min-w-0 flex-1 text-center">
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="cf-nav-tab font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white"
                  >
                    {p.name}
                  </a>
                  <span className="block text-xs text-zinc-300">
                    {p.period === "EXTRA" && `${PERIOD_LABEL.EXTRA}, `}
                    {p.period === "PENALTIES" && `${PERIOD_LABEL.PENALTIES} ${no}, `}
                    <span className="font-mono">{p.rating}</span>
                  </span>
                </span>
                {goal(away.id)}
              </li>
            );
          })}
        </ol>
      )}

      {match.status === "SCHEDULED" && (
        <div className="mt-5 text-center text-sm text-zinc-200">
          <p>
            {match.period === "NORMAL"
              ? match.playBy && `Play by ${deadlineLabel(match.playBy)}`
              : match.period === "EXTRA"
                ? `All level. ${PERIOD_LABEL.EXTRA}: whoever solves it first wins.`
                : `Still level. ${PERIOD_LABEL.PENALTIES} is next: one easy problem, first to solve it wins.`}
          </p>
          {mySide && (
            <div className="mt-4 flex flex-col items-center gap-3">
              {mySide === "home" && !iAmReady && match.period === "NORMAL" && (
                <label className="flex items-center gap-3">
                  {home.members.length ? "Your team's topic" : "Your topic"}
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    // The winter themes repaint every select light, so this one is light everywhere.
                    className="h-10 rounded-lg !bg-white px-3 font-semibold !text-[#04150c] outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <option value="" disabled>
                      Pick one
                    </option>
                    {DUEL_TOPIC_TAGS.map((tag) => (
                      <option key={tag}>{tag}</option>
                    ))}
                  </select>
                </label>
              )}
              {iAmReady ? (
                <>
                  <p>
                    {rivalReady ? "Both ready. Picking the problems." : <>Waiting for <bdi>{rival.name}</bdi> to press ready.</>}
                  </p>
                  <Button
                    variant="ghost"
                    className={quietButton}
                    disabled={busy || rivalReady}
                    onClick={() => run({ action: "ready", matchId: match.id, ready: false })}
                  >
                    Not ready
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    className={cn(primaryButton, "h-11 px-8")}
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
                    {busy ? "One moment" : home.members.length ? "We're ready" : "I'm ready"}
                  </Button>
                  <p className="text-zinc-300">
                    {rivalReady ? (
                      <>
                        <bdi>{rival.name}</bdi> is ready. The clock starts when you press.
                      </>
                    ) : (
                      `${rules.problems === 1 ? "1 problem" : `${rules.problems} problems`}, ${rules.minutes} minutes. The clock starts when both press ready.`
                    )}
                  </p>
                </>
              )}
            </div>
          )}
          {!mySide && (match.homeReady || match.awayReady) && (
            <p className="mt-1">
              <bdi>{(match.homeReady ? home : away).name}</bdi> is ready.
            </p>
          )}
        </div>
      )}

      {error && (
        <p className="mt-4 rounded-lg bg-red-500/25 px-4 py-2 text-center text-sm text-white">{error}</p>
      )}

      {canHost && (
        <details className="mt-6 border-t border-white/10 pt-3 text-sm text-zinc-200">
          <summary className="cursor-pointer py-1 outline-none focus-visible:ring-2 focus-visible:ring-white">
            Host tools
          </summary>
          <div key={match.id} className="mt-2 flex flex-wrap gap-2">
            {match.status !== "FINISHED" && (
              <>
                {[home, away].map((winner) => (
                  <ConfirmButton
                    key={winner.id}
                    label={`${walkoverGoals(edition.matchProblems)}–0 to ${winner.name}`}
                    confirmLabel="Record the walkover"
                    disabled={busy}
                    onConfirm={() => run({ action: "award", matchId: match.id, winnerId: winner.id })}
                  />
                ))}
                {match.round === "LEAGUE" && (
                  <ConfirmButton
                    label="Neither showed up"
                    confirmLabel="Record a loss for both"
                    disabled={busy}
                    onConfirm={() => run({ action: "award", matchId: match.id, winnerId: null })}
                  />
                )}
              </>
            )}
            {begun && (
              <ConfirmButton
                label="Replay the match"
                confirmLabel="Erase this result"
                disabled={busy}
                onConfirm={() => run({ action: "replay", matchId: match.id })}
              />
            )}
          </div>
        </details>
      )}
    </section>
  );
}

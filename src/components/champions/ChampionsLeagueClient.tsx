// src/components/champions/ChampionsLeagueClient.tsx
"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Play, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  hasSeenIntro,
  INTRO_EVENT,
  isIntroRequested,
  isSoundOn,
  markIntroSeen,
  requestIntro,
  setSoundOn,
  stopAnthem,
} from "@/lib/champions-intro";
import { apiErrorMessage } from "@/lib/api-error";
import {
  championsFormat,
  DEFAULT_CHAMPIONS_SIZE,
  type ChampionsFormat,
} from "@/lib/champions-league";
import { MAX_PENALTIES, PERIOD_RULES, WALKOVER_GOALS } from "@/lib/champions-match";
import type { ChampionsState } from "@/lib/champions-store";
import { canHostChampions } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { ChampionsIntro } from "./ChampionsIntro";
import { ChampionsOpponents } from "./ChampionsOpponents";
import { ChampionsSeason, PublishCalendarForm } from "./ChampionsSeason";
import { ChampionsReplay, ChampionsStage } from "./ChampionsStage";
import {
  ChampionsRegistration,
  ConfirmButton,
  OpenEditionForm,
  primaryButton,
  quietButton,
  type RunAction,
} from "./ChampionsRegistration";
import { ChampionsTrophy } from "./ChampionsTrophy";

type Phase = "gate" | "playing" | "done";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

const routesOf = (f: ChampionsFormat) => [
  { ranks: `1–${f.directTo}`, to: f.directRound, size: f.directTo, bar: "bg-sky-300" },
  {
    ranks: `${f.directTo + 1}–${f.playoffTo}`,
    to: "Knockout play-offs",
    size: f.playoffTo - f.directTo,
    bar: "bg-violet-400",
  },
  {
    ranks: `${f.playoffTo + 1}–${f.players}`,
    to: "Eliminated",
    size: f.players - f.playoffTo,
    bar: "bg-slate-600",
  },
];

const RULES = [
  ["Match", `${PERIOD_RULES.NORMAL.problems} Codeforces problems, ${PERIOD_RULES.NORMAL.minutes} minutes`],
  ["Goal", "Solve a problem before your opponent"],
  ["Points", "Win 3, draw 1, loss 0"],
  ["Home side", "Picks the topic"],
  ["Knockouts", "One match, winner goes through"],
  ["No-show", `${WALKOVER_GOALS}–0 to the other player`],
  ["Knockout ends level", `Extra time: one problem, ${PERIOD_RULES.EXTRA.minutes} minutes`],
  ["Penalties", `One easy problem at a time, first to solve wins, up to ${MAX_PENALTIES}`],
];

const POLL_MS = 5_000;
const STAGE_POLL_MS = 1_200;
const QUIET_POLL_MS = 20_000;

export function ChampionsLeagueClient() {
  const [phase, setPhase] = useState<Phase>("done");
  const [introRun, setIntroRun] = useState(0);
  const [soundOn, setSound] = useState(true);

  useBeforePaint(() => {
    setSound(isSoundOn());
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const open = () => {
      if (calm) return markIntroSeen();
      setPhase("playing");
      setIntroRun((n) => n + 1);
    };
    if (isIntroRequested()) open();
    else if (!calm && !hasSeenIntro()) setPhase("gate");

    // The tab pressed while already standing on this page.
    window.addEventListener(INTRO_EVENT, open);
    return () => {
      window.removeEventListener(INTRO_EVENT, open);
      stopAnthem();
    };
  }, []);

  const { data: session } = useSession();
  const canHost = canHostChampions(session?.user?.role);
  const [state, setState] = useState<ChampionsState | null>(null);
  const [actionError, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const error = actionError ?? (loadFailed ? "The Champions League could not be loaded. Trying again." : null);
  const [busy, setBusy] = useState(false);
  const [replaying, setReplaying] = useState(false);
  /** The edition whose stage this visitor walked away from. */
  const [leftStage, setLeftStage] = useState<string | null>(null);

  const [clockOffset, setClockOffset] = useState(0);

  /** Answers can overtake each other; an older one never replaces a newer one. */
  const show = useCallback((next: ChampionsState) => {
    setClockOffset(new Date(next.now).getTime() - Date.now());
    setState((shown) => (shown && shown.now > next.now ? shown : next));
  }, []);

  const loading = useRef(false);
  const load = useCallback(async (sync = false) => {
    if (loading.current) return;
    loading.current = true;
    try {
      const res = await fetch(
        "/api/champions",
        sync
          ? { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"action":"sync"}' }
          : { cache: "no-store" }
      );
      const body = await res.json();
      if (!res.ok) throw new Error(apiErrorMessage(body));
      show(body);
      // A refusal the visitor caused stays until they act again.
      setLoadFailed(false);
    } catch (err) {
      console.warn("[champions]", err);
      setLoadFailed(true);
    } finally {
      loading.current = false;
    }
  }, [show]);

  const run: RunAction = async (body) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/champions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const reply = await res.json();
      if (!res.ok) throw new Error(apiErrorMessage(reply));
      show(reply);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The request could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const edition = state?.edition ?? null;
  const drawing = edition?.status === "DRAWING";
  const drawn = edition?.status === "DRAWN";
  // People join until the draw, and the stage has to follow the host's hand closely.
  const matches = edition ? [...edition.matches, ...edition.knockouts] : [];
  const live = matches.some((m) => m.status === "LIVE");
  const someoneReady = matches.some((m) => m.homeReady || m.awayReady);
  const pollMs = drawing ? STAGE_POLL_MS : drawn && !live && !someoneReady ? QUIET_POLL_MS : POLL_MS;
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (busy) return;
    const refresh = () => {
      if (!document.hidden) void load(live);
    };
    // Opening the page on a match that ended unseen has to settle it straight away.
    if (live) refresh();
    const timer = window.setInterval(refresh, pollMs);
    // Players come back from Codeforces and want the score now.
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [pollMs, live, busy, load]);

  const format = championsFormat(edition?.players ?? DEFAULT_CHAMPIONS_SIZE);
  const routes = routesOf(format);
  // The last reveal ends the draw, but the audience still has to see it on stage.
  const [watched, setWatched] = useState<string | null>(null);
  useEffect(() => {
    if (drawing) setWatched(edition.id);
  }, [drawing, edition?.id]);
  const onStage = (drawing || (drawn && watched === edition.id)) && leftStage !== edition.id;

  const headline = !state
    ? null
    : !edition
      ? "No edition is open right now."
      : drawing
        ? "The draw is live."
        : !drawn
          ? "Registration is open."
          : !edition.calendarPublished
            ? "The draw is complete. The calendar follows."
            : live
              ? "A match is being played now."
              : !edition.knockouts.length
                ? "The league phase is on."
                : edition.knockouts.some((m) => m.round === "FINAL" && m.winnerId)
                  ? "We have a champion."
                  : "The knockouts are on.";

  const changeSound = (on: boolean) => {
    setSoundOn(on);
    setSound(on);
  };

  const finish = () => {
    markIntroSeen();
    setPhase("done");
  };

  return (
    <>
      {phase !== "done" && (
        <ChampionsIntro
          key={introRun}
          gate={phase === "gate"}
          soundOn={soundOn}
          onSoundChange={changeSound}
          onNeedsClick={() => setPhase("gate")}
          onEnter={() => setPhase("playing")}
          onDone={finish}
        />
      )}

      {edition && onStage && phase === "done" && (
        <ChampionsStage
          edition={edition}
          step={edition.drawStep}
          error={error}
          onLeave={() => setLeftStage(edition.id)}
          host={
            canHost
              ? {
                  busy,
                  onNext: () => run({ action: "advanceDraw", from: edition.drawStep }),
                  onFinish: () => run({ action: "finishDraw" }),
                }
              : undefined
          }
        />
      )}
      {edition && drawn && replaying && (
        <ChampionsReplay edition={edition} onLeave={() => setReplaying(false)} />
      )}

      <div className="overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_75%_20%,#2a2f8f_0%,#101a55_38%,#050a26_78%)] text-white shadow-xl">
        <div className="flex flex-col-reverse items-center gap-6 px-6 py-8 sm:flex-row sm:justify-between sm:px-10 sm:py-12">
          <div className="max-w-xl text-center sm:text-left">
            <h1 className="text-3xl font-extrabold uppercase leading-tight tracking-wide text-white sm:text-5xl">
              {edition?.title ?? "Champions League"}
            </h1>
            <p className="mt-3 text-base text-sky-100">
              {format.players} players, one table, one cup. Codeforces is the referee.
            </p>
            <p className="mt-1 min-h-5 text-sm text-slate-300">{headline}</p>
            <div className="mt-6 flex justify-center gap-2 sm:justify-start">
              <Button
                onClick={requestIntro}
                className="rounded-full bg-sky-300 px-5 font-bold text-[#0b1450] hover:bg-sky-200"
              >
                <Play className="h-4 w-4" /> Play opening
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => changeSound(!soundOn)}
                aria-pressed={soundOn}
                aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
                className="rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white"
              >
                {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <ChampionsTrophy className="h-44 shrink-0 drop-shadow-[0_0_35px_rgba(125,170,255,0.6)] sm:mr-8 sm:h-64" />
        </div>

        {error && (
          <p role="alert" className="border-t border-white/10 bg-red-500/25 px-6 py-3 text-sm text-white sm:px-10">
            {error}
          </p>
        )}

        {edition?.status === "REGISTRATION" && (
          <div className="border-t border-white/10 px-6 py-8 sm:px-10">
            <ChampionsRegistration
              edition={edition}
              myEntryId={state?.myEntryId ?? null}
              verified={state?.verified ?? false}
              canHost={canHost}
              busy={busy}
              run={run}
            />
          </div>
        )}
        {state && !edition && canHost && (
          <div className="border-t border-white/10 px-6 py-8 sm:px-10">
            <OpenEditionForm busy={busy} run={run} />
          </div>
        )}
        {edition && drawing && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-8 sm:px-10">
            <h2 className="text-lg font-bold text-white">The draw is on now</h2>
            <Button className={primaryButton} onClick={() => setLeftStage(null)}>
              {canHost ? "Back to the stage" : "Watch it live"}
            </Button>
          </div>
        )}
        {edition && drawn && (
          <div className="border-t border-white/10 px-6 py-8 sm:px-10">
            {edition.calendarPublished && (
              <ChampionsSeason
                edition={edition}
                myEntryId={state?.myEntryId ?? null}
                canHost={canHost}
                clockOffset={clockOffset}
                busy={busy}
                error={actionError}
                run={run}
              />
            )}
            {!edition.calendarPublished && canHost && <PublishCalendarForm busy={busy} run={run} />}
            {/* Once the season runs, the draw is history: one press away. */}
            <details key={String(edition.calendarPublished)} open={!edition.calendarPublished}>
              <summary className="mb-2 cursor-pointer text-lg font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-white">
                Draw results
              </summary>
              <ChampionsOpponents edition={edition} myEntryId={state?.myEntryId ?? null} />
            </details>
            <div className="mt-7 flex flex-wrap gap-2">
              <Button variant="ghost" className={quietButton} onClick={() => setReplaying(true)}>
                Replay the draw
              </Button>
              {canHost && (
                <ConfirmButton
                  label="Cancel edition"
                  confirmLabel="Cancel this edition"
                  disabled={busy}
                  onConfirm={() => run({ action: "cancel", editionId: edition.id })}
                />
              )}
            </div>
          </div>
        )}

        <div className="border-t border-white/10 px-6 py-8 sm:px-10">
          <h2 className="text-lg font-bold text-white">League phase</h2>
          <p className="mt-1 text-sm text-slate-300">
            {format.matchesPerPlayer} matches each, two opponents from every pot, {format.totalMatches} in total.
          </p>
          {/* One block per finishing place, so the cut-offs read at a glance. */}
          <div className="mt-5 flex gap-3" aria-hidden="true">
            {routes.map((route) => (
              <div key={route.to} className="flex gap-1" style={{ flexGrow: route.size }}>
                {Array.from({ length: route.size }, (_, i) => (
                  <span key={i} className={cn("h-3 flex-1 rounded-sm", route.bar)} />
                ))}
              </div>
            ))}
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            {routes.map((route) => (
              <div key={route.to} className="flex items-center gap-3">
                <span className={cn("h-8 w-1 rounded-full", route.bar)} aria-hidden="true" />
                <div>
                  <dt className="font-mono text-sm font-bold text-white">{route.ranks}</dt>
                  <dd className="text-sm text-slate-300">{route.to}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <div className="border-t border-white/10 px-6 py-8 sm:px-10">
          <h2 className="text-lg font-bold text-white">Match rules</h2>
          <dl className="mt-3 grid gap-x-10 sm:grid-cols-2">
            {RULES.map(([name, rule]) => (
              <div key={name} className="flex justify-between gap-4 border-b border-white/10 py-2.5 text-sm">
                <dt className="text-slate-300">{name}</dt>
                <dd className="text-right font-medium text-white">{rule}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </>
  );
}

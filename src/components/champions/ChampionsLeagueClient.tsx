// src/components/champions/ChampionsLeagueClient.tsx
"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Play, Trophy, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  hasCelebrated,
  hasSeenIntro,
  INTRO_EVENT,
  isIntroRequested,
  isSoundOn,
  markCelebrated,
  markIntroSeen,
  requestIntro,
  setSoundOn,
  stopAnthem,
} from "@/lib/champions-intro";
import { apiErrorMessage } from "@/lib/api-error";
import { defaultSettings } from "@/lib/champions-league";
import type { ChampionsState } from "@/lib/champions-store";
import { canHostChampions } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { ChampionsCelebration } from "./ChampionsCelebration";
import { ChampionsIntro } from "./ChampionsIntro";
import { ChampionsOpponents } from "./ChampionsOpponents";
import {
  ChampionsRegistration,
  ConfirmButton,
  primaryButton,
  quietButton,
  type RunAction,
} from "./ChampionsRegistration";
import { ChampionsRules } from "./ChampionsRules";
import { ChampionsMatches } from "./ChampionsSeason";
import { ChampionsSettingsForm, Choice, LEVELS } from "./ChampionsSettings";
import { ChampionsReplay, ChampionsStage } from "./ChampionsStage";
import { ChampionsStadium } from "./ChampionsStadium";
import { ChampionsTable } from "./ChampionsTable";
import { ChampionsTrophy } from "./ChampionsTrophy";

type Phase = "gate" | "playing" | "done";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

const VIEW_LABEL = {
  players: "Players",
  mine: "My matches",
  fixtures: "Fixtures",
  table: "Table",
  knockouts: "Knockouts",
  draw: "Draw",
  rules: "Rules",
  settings: "Settings",
} as const;
type View = keyof typeof VIEW_LABEL;

/** What the rules tab describes before anybody has opened an edition. */
const EXAMPLE = {
  ...defaultSettings(18),
  title: "",
  teamSize: 1,
  matchProblems: 3,
  matchMinutes: 45,
  roundDays: 7,
  ratingMin: 800,
  ratingMax: 1200,
};

const POLL_MS = 5_000;
const STAGE_POLL_MS = 1_200;
const QUIET_POLL_MS = 20_000;
const RETRY_MS = 1_500;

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
  const failures = useRef(0);
  const retry = useRef<number>();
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
      failures.current = 0;
      setLoadFailed(false);
    } catch (err) {
      console.warn("[champions]", err);
      // One missed answer is a hiccup: ask again at once, and speak up only if it stays.
      failures.current++;
      setLoadFailed(failures.current > 1);
      window.clearTimeout(retry.current);
      if (failures.current === 1) retry.current = window.setTimeout(() => void load(), RETRY_MS);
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
  // Team mates of whoever presses ready must not lose the first seconds of their match.
  const inTeam = Boolean(state?.myEntryId && edition && edition.teamSize > 1);
  const quiet = drawn && !live && !someoneReady && !inTeam;
  const pollMs = drawing ? STAGE_POLL_MS : quiet ? QUIET_POLL_MS : POLL_MS;
  useEffect(() => {
    void load();
    return () => window.clearTimeout(retry.current);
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

  const myEntryId = state?.myEntryId ?? null;
  const final = edition?.knockouts.find((m) => m.round === "FINAL" && m.status === "FINISHED");
  const champion = edition?.entries.find((e) => e.id === final?.winnerId);
  const myLive = matches.some((m) => m.status === "LIVE" && (m.homeId === myEntryId || m.awayId === myEntryId));

  // ---- Which part of the league is on show; the address remembers it ----
  const views: View[] = !edition
    ? canHost
      ? ["settings", "rules"]
      : ["rules"]
    : edition.status === "REGISTRATION"
      ? ["players", "rules"]
      : !edition.calendarPublished
        ? ["draw", "rules"]
        : [...(myEntryId ? (["mine"] as const) : []), "fixtures", "table", "knockouts", "draw", "rules"];
  if (edition && canHost) views.push("settings");
  const [asked, setAsked] = useState<string>("");
  useEffect(() => {
    const read = () => setAsked(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const view = views.find((v) => v === asked) ?? (champion ? "knockouts" : views[0]);
  // On a phone the row of tabs is wider than the screen.
  const tabRow = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const row = tabRow.current?.parentElement;
    const tab = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [view, views.length]);
  const openView = (next: View) => {
    setAsked(next);
    window.history.replaceState(window.history.state, "", `#${next}`);
  };

  // ---- The lift, once by itself and then whenever somebody asks for it ----
  const [lifting, setLifting] = useState(false);
  useEffect(() => {
    if (!edition || !champion || phase !== "done" || hasCelebrated(edition.id)) return;
    markCelebrated(edition.id);
    setLifting(true);
  }, [edition, champion, phase]);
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
                : champion
                  ? `${champion.name} is the champion.`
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
      {edition && champion && lifting && (
        <ChampionsCelebration
          name={champion.name}
          title={edition.title}
          isMe={champion.id === myEntryId}
          isTeam={edition.teamSize > 1}
          onDone={() => setLifting(false)}
        />
      )}

      <div className="overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_75%_0%,#2a2f8f_0%,#101a55_42%,#050a26_85%)] text-white shadow-xl">
        <div className="relative isolate flex items-center justify-between gap-6 px-6 pb-7 pt-7 sm:px-10 sm:pb-9 sm:pt-9">
          <ChampionsStadium centre={0.84} className="-z-10" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#050a26] via-[#050a26]/75 to-transparent" />
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold uppercase leading-tight tracking-wide text-white sm:text-4xl">
              {edition?.title ?? "Champions League"}
            </h1>
            <p className="mt-2 min-h-6 text-base text-sky-100">
              <bdi>{headline}</bdi>
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {champion && (
                <Button
                  onClick={() => setLifting(true)}
                  className="rounded-full bg-amber-300 px-5 font-bold text-[#0b1450] hover:bg-amber-200"
                >
                  <Trophy className="h-4 w-4" /> Lift the cup
                </Button>
              )}
              <Button onClick={requestIntro} variant="ghost" className={quietButton}>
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
          <ChampionsTrophy className="h-32 shrink-0 drop-shadow-[0_0_28px_rgba(125,170,255,0.55)] sm:mr-8 sm:h-52" />
        </div>

        {state && (
          <nav aria-label="Champions League" className="relative overflow-x-auto [scrollbar-width:none] border-b border-white/15 px-4 sm:px-8">
            <ul ref={tabRow} className="flex min-w-max gap-1">
              {views.map((v) => (
                <li key={v}>
                  <button
                    type="button"
                    aria-current={v === view ? "page" : undefined}
                    onClick={() => openView(v)}
                    className={cn(
                      "relative h-12 whitespace-nowrap px-2.5 text-sm font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white sm:px-4",
                      v === view ? "text-white" : "text-slate-300 hover:text-white"
                    )}
                  >
                    {v === "settings" && !edition
                      ? "New league"
                      : v === "players" && edition && edition.teamSize > 1
                        ? "Teams"
                        : VIEW_LABEL[v]}
                    {v === "mine" && myLive && (
                      <span className="ml-2 inline-block h-2 w-2 rounded-full bg-amber-300">
                        <span className="sr-only">Playing now</span>
                      </span>
                    )}
                    {/* Not a border: the winter themes repaint every bordered button. */}
                    {v === view && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-sky-300" />}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {error && (
          <p role="alert" className="bg-red-500/25 px-6 py-3 text-sm text-white sm:px-10">
            {error}
          </p>
        )}

        {state && (
          <div className="min-h-80 px-4 py-7 sm:px-10 sm:py-9">
            {edition && drawing && view === "draw" && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-lg font-bold text-white">The draw is on now</h2>
                <Button className={primaryButton} onClick={() => setLeftStage(null)}>
                  {canHost ? "Back to the stage" : "Watch it live"}
                </Button>
              </div>
            )}
            {edition && view === "players" && (
              <ChampionsRegistration
                edition={edition}
                myEntryId={myEntryId}
                verified={state.verified}
                canHost={canHost}
                busy={busy}
                run={run}
              />
            )}
            {edition && (view === "mine" || view === "fixtures" || view === "knockouts") && (
              <ChampionsMatches
                key={view}
                scope={view}
                edition={edition}
                myEntryId={myEntryId}
                canHost={canHost}
                clockOffset={clockOffset}
                busy={busy}
                error={actionError}
                run={run}
              />
            )}
            {edition && view === "table" && <ChampionsTable edition={edition} myEntryId={myEntryId} />}
            {edition && drawn && view === "draw" && (
              <>
                <div className="mb-6 flex flex-wrap gap-2">
                  {canHost && !edition.calendarPublished && (
                    <Button className={primaryButton} disabled={busy} onClick={() => run({ action: "publishCalendar" })}>
                      Publish the calendar
                    </Button>
                  )}
                  <Button variant="ghost" className={quietButton} onClick={() => setReplaying(true)}>
                    Replay the draw
                  </Button>
                </div>
                <ChampionsOpponents edition={edition} myEntryId={myEntryId} />
              </>
            )}
            {view === "rules" && <ChampionsRules settings={edition ?? EXAMPLE} />}
            {view === "settings" && canHost && (
              <div className="space-y-10">
                {!edition || champion ? (
                  <ChampionsSettingsForm key="new" busy={busy} run={run} />
                ) : edition.status === "REGISTRATION" ? (
                  <ChampionsSettingsForm
                    key={edition.id}
                    current={edition}
                    joined={edition.entries.length}
                    busy={busy}
                    run={run}
                  />
                ) : (
                  <Choice
                    legend="Problem rating"
                    hint="For the matches still to start. The rest was fixed by the draw."
                    options={LEVELS}
                    chosen={([min, max]) => min === edition.ratingMin && max === edition.ratingMax}
                    label={([min, max]) => `${min}–${max}`}
                    disabled={busy}
                    onPick={([ratingMin, ratingMax]) => run({ action: "setLevel", ratingMin, ratingMax })}
                  />
                )}
                {edition && !champion && (
                  <ConfirmButton
                    label="Cancel this league"
                    confirmLabel="Cancel it for everyone"
                    disabled={busy}
                    onConfirm={() => run({ action: "cancel", editionId: edition.id })}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

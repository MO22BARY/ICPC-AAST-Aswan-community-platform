// src/components/champions/ChampionsLeagueClient.tsx
"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { BookOpen, Play, Plus, Settings, Volume2, VolumeX } from "lucide-react";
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
  stopTheme,
} from "@/lib/champions-intro";
import { apiErrorMessage } from "@/lib/api-error";
import { CUP_NAME, defaultSettings } from "@/lib/champions-league";
import { knockoutRounds, tiesIn } from "@/lib/champions-match";
import type { ChampionsState } from "@/lib/champions-store";
import { canHostChampions } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { ChampionsCelebration } from "./ChampionsCelebration";
import { ChampionsIntro } from "./ChampionsIntro";
import { ChampionsDraw } from "./ChampionsDraw";
import { ChampionsRegistration } from "./ChampionsRegistration";
import { ChampionsRules } from "./ChampionsRules";
import { ChampionsHome, ChampionsMatches, ChampionsStandings } from "./ChampionsSeason";
import { ChampionsSettingsForm, Choice, LEVELS } from "./ChampionsSettings";
import { ChampionsStage } from "./ChampionsStage";
import { ChampionsTrophy } from "./ChampionsTrophy";
import {
  ConfirmButton,
  iconButton,
  panel,
  primaryButton,
  quietButton,
  SectionHead,
  Tag,
  type RunAction,
} from "./ui";

type Phase = "gate" | "playing" | "done";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

const TAB_LABEL = { home: "Home", matches: "Matches", standings: "Standings", draw: "Draw" } as const;
type Tab = keyof typeof TAB_LABEL;
/** Rules and settings are icons beside the tabs: looked up now and then, not lived in. */
type View = Tab | "rules" | "settings";

/** What the rules describe before anybody has opened an edition. */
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
      stopTheme();
    };
  }, []);

  const { data: session } = useSession();
  const canHost = canHostChampions(session?.user?.role);
  const [state, setState] = useState<ChampionsState | null>(null);
  const [actionError, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const error = actionError ?? (loadFailed ? "The cup could not be loaded. Trying again." : null);
  const [busy, setBusy] = useState(false);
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
  const retry = useRef<number | undefined>(undefined);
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

  // ---- Which part of the cup is on show; the address remembers it ----
  const tabs: Tab[] = [
    "home",
    ...(edition?.calendarPublished ? (["matches", "standings"] as const) : []),
    ...(drawn ? (["draw"] as const) : []),
  ];
  const [asked, setAsked] = useState<string>("");
  useEffect(() => {
    const read = () => setAsked(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const view: View =
    asked === "rules" || (asked === "settings" && canHost) ? asked : (tabs.find((t) => t === asked) ?? "home");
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

  const shownMatches = edition?.knockouts.length ? edition.knockouts : (edition?.matches ?? []);
  // Later rounds have no matches yet, but they are still to be played.
  const total = edition?.knockouts.length
    ? knockoutRounds(edition).reduce((sum, round) => sum + tiesIn(round, edition), 0)
    : shownMatches.length;
  const done = shownMatches.filter((m) => m.status === "FINISHED").length;
  const headline = !state
    ? null
    : !edition
      ? "No cup is open"
      : drawing
        ? "The draw is live"
        : !drawn
          ? "Registration is open"
          : !edition.calendarPublished
            ? "The draw is done. Fixtures are next."
            : champion
              ? `${champion.name} won the cup`
              : `${edition.knockouts.length ? "Knockouts" : "League"}: ${done}/${total} played`;

  const season = edition?.calendarPublished
    ? { edition, myEntryId, canHost, clockOffset, busy, error: actionError, run }
    : null;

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
                  // Whoever skips the show wants the result, not its last scene.
                  onFinish: () => void run({ action: "finishDraw" }).then(() => setLeftStage(edition.id)),
                }
              : undefined
          }
        />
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

      <div className="cup overflow-hidden rounded-2xl bg-cup-ground/90 text-cup-ink shadow-xl">
        {/* Plain divs: the winter themes repaint every <header>. */}
        <div className="bg-cup-paper shadow-[0_2px_0_rgb(var(--cup-seam))]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 sm:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
              <ChampionsTrophy className="h-14 shrink-0 sm:h-16" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-lg font-extrabold leading-tight sm:text-2xl">{edition?.title ?? CUP_NAME}</h1>
                  {(live || drawing) && (
                    <span className="max-sm:hidden">
                      <Tag tone="live">Live</Tag>
                    </span>
                  )}
                </div>
                <p className="mt-0.5 min-h-5 text-sm leading-5 text-cup-soft">
                  {/* On a phone the tag is only a dot here, so the name of the cup fits above. */}
                  {(live || drawing) && (
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-500 motion-safe:animate-pulse sm:hidden">
                      <span className="sr-only">Live</span>
                    </span>
                  )}
                  <bdi>{headline}</bdi>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-0.5">
              <Button variant="ghost" size="icon" onClick={requestIntro} aria-label="Play the opening" title="Opening" className={iconButton}>
                <Play className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => changeSound(!soundOn)}
                aria-pressed={soundOn}
                aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
                title="Sound"
                className={cn(iconButton, "hidden sm:inline-flex")}
              >
                {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </Button>
              {(
                [
                  { to: "rules", label: "Rules", Icon: BookOpen, show: true },
                  { to: "settings", label: edition ? "Settings" : "New cup", Icon: edition ? Settings : Plus, show: canHost },
                ] as const
              ).map(
                ({ to, label, Icon, show: visible }) =>
                  visible && (
                    <Button
                      key={to}
                      variant="ghost"
                      size="icon"
                      aria-label={label}
                      title={label}
                      aria-current={view === to ? "page" : undefined}
                      onClick={() => openView(view === to ? "home" : to)}
                      className={cn(iconButton, view === to && "bg-cup-main text-cup-on-main hover:bg-cup-main hover:text-cup-on-main")}
                    >
                      <Icon className="h-4 w-4" />
                    </Button>
                  )
              )}
            </div>
            {/* One tab alone says nothing, unless it is the way back. */}
            {state && (tabs.length > 1 || view !== "home") && (
              <nav aria-label={CUP_NAME} className="w-full lg:order-none lg:w-auto">
                <ul className="flex gap-1">
                  {tabs.map((t) => (
                    <li key={t} className="flex-1 lg:flex-none">
                      <button
                        type="button"
                        aria-current={t === view ? "page" : undefined}
                        onClick={() => openView(t)}
                        className={cn(
                          "h-10 w-full whitespace-nowrap rounded-full px-2 text-sm font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-cup-main sm:px-5",
                          t === view ? "bg-cup-main text-cup-on-main" : "text-cup-ink hover:bg-cup-tint"
                        )}
                      >
                        {TAB_LABEL[t]}
                        {t === "home" && myLive && (
                          <span className="ml-2 inline-block h-2 w-2 rounded-full bg-amber-400">
                            <span className="sr-only">Playing now</span>
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="bg-red-500/15 px-4 py-3 text-sm font-semibold text-cup-ink sm:px-8">
            {error}
          </p>
        )}

        {state && (
          <div className="min-h-80 px-4 py-6 sm:px-8 sm:py-8">
            {view === "home" && !edition && (
              <section className={cn(panel, "flex flex-col items-center px-6 py-12 text-center")}>
                <ChampionsTrophy className="h-48" />
                <h2 className="mt-7 text-2xl font-extrabold sm:text-3xl">The next cup will start here</h2>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {canHost && (
                    <Button className={primaryButton} onClick={() => openView("settings")}>
                      Open a new cup
                    </Button>
                  )}
                  <Button variant="ghost" className={quietButton} onClick={() => openView("rules")}>
                    How it works
                  </Button>
                </div>
              </section>
            )}
            {view === "home" && edition && !drawn && (
              <section className={cn(panel, "p-5 sm:p-8")}>
                {drawing ? (
                  <SectionHead title="The draw is live">
                    <Button className={primaryButton} onClick={() => setLeftStage(null)}>
                      {canHost ? "Back to the draw" : "Watch"}
                    </Button>
                  </SectionHead>
                ) : (
                  <ChampionsRegistration
                    edition={edition}
                    myEntryId={myEntryId}
                    verified={state.verified}
                    canHost={canHost}
                    busy={busy}
                    run={run}
                  />
                )}
              </section>
            )}
            {view === "home" && edition && drawn && !edition.calendarPublished && (
              <section className={cn(panel, "p-5 sm:p-8")}>
                <SectionHead
                  title={canHost ? "Start the league" : "The draw is done"}
                  note={canHost ? "Opens the matches and sets the deadlines." : "The matches open soon."}
                >
                  <Button variant="ghost" className={quietButton} onClick={() => openView("draw")}>
                    See the draw
                  </Button>
                  {canHost && (
                    <ConfirmButton
                      label="Start"
                      confirmLabel="Start for everyone"
                      disabled={busy}
                      className={primaryButton}
                      onConfirm={() => run({ action: "publishCalendar" })}
                    />
                  )}
                </SectionHead>
              </section>
            )}
            {edition && season && view === "home" && (
              <ChampionsHome {...season} onStandings={() => openView("standings")} onLift={() => setLifting(true)} />
            )}
            {edition && season && view === "matches" && <ChampionsMatches {...season} />}
            {edition && season && view === "standings" && <ChampionsStandings {...season} />}
            {edition && view === "draw" && (
              <section className={cn(panel, "p-5 sm:p-8")}>
                <ChampionsDraw edition={edition} myEntryId={myEntryId} />
              </section>
            )}
            {view === "rules" && <ChampionsRules settings={edition ?? EXAMPLE} />}
            {view === "settings" && canHost && (
              <div className="space-y-6">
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
                  <section className={cn(panel, "p-5 sm:p-6")}>
                    <Choice
                      legend="Problem rating"
                      hint="Applies to matches that have not started."
                      options={LEVELS}
                      chosen={([min, max]) => min === edition.ratingMin && max === edition.ratingMax}
                      label={([min, max]) => `${min}–${max}`}
                      disabled={busy}
                      onPick={([ratingMin, ratingMax]) => run({ action: "setLevel", ratingMin, ratingMax })}
                    />
                  </section>
                )}
                {edition && !champion && (
                  <section className={cn(panel, "p-5 sm:p-6")}>
                    <SectionHead title="Cancel the cup" note="Closes it for everyone.">
                      <ConfirmButton
                        label="Cancel cup"
                        confirmLabel="Cancel for everyone"
                        disabled={busy}
                        onConfirm={() => run({ action: "cancel", editionId: edition.id })}
                      />
                    </SectionHead>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

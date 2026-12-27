// src/components/duels/DuelsArenaClient.tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  History,
  Loader2,
  Plus,
  Radio,
  ShieldAlert,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toast } from "@/components/feedback/toast";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill, type PillColor } from "@/components/data-display/status-pill";
import { SearchInput } from "@/components/forms/search-input";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import { DUEL_RULES, LOBBY_HOURS, type DuelRulesKey } from "@/lib/duel-rules";
import { DUEL_RANK_TIERS, getDuelRankTier } from "@/lib/duel-rank";
import { apiErrorMessage } from "@/lib/api-error";
import { displayNameClass } from "@/lib/community-title";
import { cn } from "@/lib/utils";
import { DuelDelta, DuelMatchCard, type DuelCardData } from "./DuelMatchCard";
import { AcceptDuel } from "./AcceptDuel";
import { duelFacts } from "./duel-card";
import { DuelQuickLaunch, type DuelLaunchPayload, type WhoPlays } from "./DuelQuickLaunch";
import { DuelRankBadge, DuelRankCard } from "./DuelRankBadge";
import { DuelRankCrest } from "@/components/duels/DuelRankCrest";
import { TeamDuelList } from "./team/TeamDuelList";
import { TeamDuelRoom } from "./team/TeamDuelRoom";
import { useTeamDuels } from "./team/use-team-duels";

type DuelRow = DuelCardData;
const MODE_COLOR: Record<DuelRulesKey, PillColor> = {
  ICPC: "sky",
  LOCKOUT: "amber",
  SPRINT: "teal",
  FREESTYLE: "neutral",
};
type ArenaTab = "arena" | "rankings" | "players" | "history";

interface VerifiedDuelPlayer {
  id: string;
  username: string;
  name: string;
  cfHandle: string;
  cfRating: number | null;
  cfRank: string | null;
  duelRating: number | null;
  duelMaxRating: number | null;
  titleColor: string | null;
  group: string | null;
  wins: number;
  losses: number;
  draws: number;
}

interface DuelsPayload {
  now: string;
  currentUser: {
    id: string;
    cfHandle: string | null;
    isVerified: boolean;
    duelRating: number | null;
    duelMaxRating: number | null;
  };
  myDuel: DuelRow | null;
  myResult: { duel: DuelRow; xp: number | null } | null;
  incomingChallenges: DuelRow[];
  openLobby: DuelRow[];
  liveArena: DuelRow[];
  lastFinished: number | null;
}

/** What only changes when a duel ends, so it is not asked for every few seconds. */
interface DuelStandings {
  /** The latest result these standings include. */
  lastFinished: number | null;
  players: VerifiedDuelPlayer[];
  record: { wins: number; losses: number; draws: number };
  recentDuels: DuelRow[];
}

const byDuelRating = (a: VerifiedDuelPlayer, b: VerifiedDuelPlayer) =>
  (b.duelRating ?? 0) - (a.duelRating ?? 0) || b.wins - a.wins || a.losses - b.losses;

/** The last result this browser closed, so a refresh does not bring it back. */
const CLOSED_RESULT_KEY = "duel-result-closed";

function readClosedResult(): string | null {
  try {
    return window.localStorage.getItem(CLOSED_RESULT_KEY);
  } catch {
    return null;
  }
}

export function DuelsArenaClient({ teamDuelId = null }: { teamDuelId?: string | null }) {
  const [data, setData] = useState<DuelsPayload | null>(null);
  const [standings, setStandings] = useState<DuelStandings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean; quiet?: boolean } | null>(null);

  // Navigation & launch state
  const [activeTab, setActiveTab] = useState<ArenaTab>("arena");
  const [mobileLauncherOpen, setMobileLauncherOpen] = useState(false);
  const [who, setWho] = useState<WhoPlays>("Individual");
  const [opponentId, setOpponentId] = useState<string>("_open");
  const [directoryQuery, setDirectoryQuery] = useState("");
  const [onlyRatedPlayers, setOnlyRatedPlayers] = useState(false);
  const mobileLauncherRef = useRef<HTMLDivElement>(null);

  // Live countdown ticker & real-time arena polling (scoped only to /duels)
  const [localMs, setNowMs] = useState(() => Date.now());
  /** How far the viewer's clock is from the server's, which the countdowns follow. */
  const [clockOffset, setClockOffset] = useState(0);
  const nowMs = localMs + clockOffset;
  const [liveEnabled, setLiveEnabled] = useState(true);
  const inFlightRef = useRef(false);
  const syncInFlightRef = useRef(false);

  const loadDuels = useCallback(async (opts?: { silent?: boolean }) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const res = await fetch("/api/duels", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (!opts?.silent) {
          setFeedback({
            text: apiErrorMessage(json, "Could not load duels."),
            ok: false,
          });
        }
        return;
      }
      setData(json as DuelsPayload);
      setClockOffset(Date.parse((json as DuelsPayload).now) - Date.now());
    } catch {
      if (!opts?.silent) {
        setFeedback({ text: "Could not reach the duels server.", ok: false });
      }
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  const loadStandings = useCallback(async () => {
    try {
      const res = await fetch("/api/duels/standings", { cache: "no-store" });
      if (res.ok) setStandings(await res.json());
    } catch {
      // What is on show stays; coming back to the tab asks again.
    }
  }, []);

  useEffect(() => {
    void Promise.all([loadDuels(), loadStandings()]).then(() => setLoading(false));
  }, [loadDuels, loadStandings]);

  // A duel ended since the standings were read.
  const lastFinished = data?.lastFinished;
  const standingsUpTo = standings?.lastFinished;
  useEffect(() => {
    if (lastFinished === undefined || standingsUpTo === undefined || lastFinished === standingsUpTo) return;
    void loadStandings();
  }, [lastFinished, standingsUpTo, loadStandings]);

  const teamDuels = useTeamDuels(liveEnabled, teamDuelId);

  const myDuelId = data?.myDuel?.id ?? null;
  const myDuelStatus = data?.myDuel?.status ?? null;
  const myDuelEndsAt = data?.myDuel?.endsAt ?? null;
  const hasLiveArena = (data?.liveArena?.length ?? 0) > 0;

  // A duel stops waiting when somebody accepts it, refuses it or lets it run out.
  const waitingDuelRef = useRef<string | null>(null);
  useEffect(() => {
    const waited = waitingDuelRef.current;
    waitingDuelRef.current = myDuelStatus === "WAITING" ? myDuelId : null;
    if (!waited || waited === waitingDuelRef.current) return;
    if (myDuelId === waited) setFeedback({ text: "Your opponent accepted. The clock is running!", ok: true });
    else if (!myDuelId) setFeedback({ text: "Your duel was declined or has expired.", ok: true, quiet: true });
  }, [myDuelId, myDuelStatus]);

  // Posting, accepting and being accepted all happen further down the page than the match.
  const myDuelRef = useRef<HTMLDivElement>(null);
  const seenDuelRef = useRef<string | null>(null);
  const loaded = data !== null;
  useEffect(() => {
    if (!loaded) return;
    const state = `${myDuelId}:${myDuelStatus}`;
    const first = seenDuelRef.current === null;
    if (seenDuelRef.current === state) return;
    seenDuelRef.current = state;
    if (!first && myDuelId) myDuelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [loaded, myDuelId, myDuelStatus]);

  // The result takes the finished duel's place and stays until it is closed or the next
  // duel begins.
  const [closedResultId, setClosedResultId] = useState<string | null>(null);
  useEffect(() => setClosedResultId(readClosedResult()), []);
  const closeResult = useCallback((duelId: string) => {
    setClosedResultId(duelId);
    try {
      window.localStorage.setItem(CLOSED_RESULT_KEY, duelId);
    } catch {
      // Private browsing: closed until the next visit.
    }
  }, []);

  const resultDuelId = data?.myResult?.duel.id ?? null;
  useEffect(() => {
    if (myDuelId && resultDuelId) closeResult(resultDuelId);
  }, [myDuelId, resultDuelId, closeResult]);

  // A duel that ends while its player reads further down the page brings the result to them.
  const resultRef = useRef<HTMLDivElement>(null);
  const lastLiveDuelRef = useRef<string | null>(null);
  useEffect(() => {
    if (myDuelStatus === "ACTIVE") {
      lastLiveDuelRef.current = myDuelId;
      return;
    }
    if (!resultDuelId || resultDuelId !== lastLiveDuelRef.current) return;
    lastLiveDuelRef.current = null;
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [resultDuelId, myDuelId, myDuelStatus]);

  // Tick 1s countdown when user has an active duel or any live arena duel is running
  useEffect(() => {
    if (myDuelStatus !== "ACTIVE" && !hasLiveArena) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [myDuelStatus, hasLiveArena]);

  // Adaptive background polling for lobby, challenges, active duel, and live arena
  const standingsMissing = standings === null;
  useEffect(() => {
    if (!liveEnabled) return;
    const intervalMs = myDuelStatus === "WAITING" || myDuelStatus === "ACTIVE" ? 5_000 : 15_000;

    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadDuels({ silent: true });
      if (standingsMissing) void loadStandings();
    };

    const id = setInterval(tick, intervalMs);

    const handleResume = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadDuels({ silent: true });
      void loadStandings();
    };

    window.addEventListener("focus", handleResume);
    document.addEventListener("visibilitychange", handleResume);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
    };
  }, [liveEnabled, myDuelStatus, standingsMissing, loadDuels, loadStandings]);

  const syncActiveDuelSilently = useCallback(
    async (duelId: string) => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      try {
        const res = await fetch(`/api/duels/${duelId}/sync`, { method: "POST" });
        if (!res.ok) return;
        const json = await res.json().catch(() => ({}));
        if (json.completed) {
          await loadDuels({ silent: true });
        } else if (json.newlySolvedCount > 0) {
          setFeedback({
            text: `${json.newlySolvedCount} new Accepted ${
              json.newlySolvedCount === 1 ? "solve" : "solves"
            }!`,
            ok: true,
          });
          await loadDuels({ silent: true });
        }
      } catch {
        // Ignore transient network errors during background sync
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [loadDuels]
  );

  // Auto-sync active duel verdicts with Codeforces every 15s (the server spaces the calls)
  useEffect(() => {
    if (!liveEnabled || myDuelStatus !== "ACTIVE" || !myDuelId) return;
    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void syncActiveDuelSilently(myDuelId);
    };
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, [liveEnabled, myDuelStatus, myDuelId, syncActiveDuelSilently]);

  // Once the time is up or the duel is decided, the result follows as soon as Codeforces has listed the last seconds.
  const timeIsUp =
    myDuelStatus === "ACTIVE" &&
    (data?.myDuel?.settling || (myDuelEndsAt !== null && nowMs >= Date.parse(myDuelEndsAt)));
  useEffect(() => {
    if (!liveEnabled || !timeIsUp || !myDuelId) return;
    const id = setInterval(() => void syncActiveDuelSilently(myDuelId), 5_000);
    return () => clearInterval(id);
  }, [liveEnabled, timeIsUp, myDuelId, syncActiveDuelSilently]);

  // A sprint's next problem opens on the clock, so nobody should see it seconds late.
  const closesAt = data?.myDuel?.closesAt ?? null;
  const problemClosed = closesAt !== null && nowMs >= Date.parse(closesAt);
  useEffect(() => {
    if (problemClosed) void loadDuels({ silent: true });
  }, [problemClosed, loadDuels]);

  const myId = data?.currentUser.id;
  const verifiedPlayers = useMemo(() => standings?.players ?? [], [standings]);
  const opponents = useMemo(() => verifiedPlayers.filter((p) => p.id !== myId), [verifiedPlayers, myId]);
  const rankings = useMemo(
    () => verifiedPlayers.filter((p) => p.duelRating !== null).sort(byDuelRating),
    [verifiedPlayers]
  );

  const filteredDirectory = useMemo(() => {
    const list = verifiedPlayers;
    const q = directoryQuery.trim().toLowerCase();
    return list.filter((u) => {
      if (onlyRatedPlayers && u.cfRating === null) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.cfHandle.toLowerCase().includes(q) ||
        (u.group && u.group.toLowerCase().includes(q))
      );
    });
  }, [verifiedPlayers, directoryQuery, onlyRatedPlayers]);

  const openLauncher = (next: WhoPlays) => {
    setWho(next);
    setMobileLauncherOpen(true);
    setTimeout(() => {
      mobileLauncherRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };

  const handleQuickChallenge = (playerId: string) => {
    setOpponentId(playerId);
    openLauncher("Individual");
  };

  /** One press: its button waits, and a refusal or a lost connection is said out loud. */
  const press = async (
    action: string,
    url: string,
    body: object,
    failed: string,
    then: (json: any) => void | Promise<void>
  ) => {
    setBusyAction(action);
    setFeedback(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        await then(json);
      } else {
        setFeedback({ text: apiErrorMessage(json, failed), ok: false });
        // Somebody else may have been quicker, so what is true now goes on show.
        await loadDuels({ silent: true });
      }
    } catch {
      setFeedback({ text: `${failed} Check your connection and try again.`, ok: false });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreate = ({ kind, ...payload }: DuelLaunchPayload) =>
    press(
      "create",
      kind === "Teams" ? "/api/team-duels" : "/api/duels",
      payload,
      "Could not create duel.",
      async (json) => {
        setMobileLauncherOpen(false);
        if (kind === "Teams") {
          teamDuels.open(json.id);
          return;
        }
        setOpponentId("_open");
        setFeedback({
          text:
            !("opponentId" in payload) || payload.opponentId === null
              ? `Open lobby duel posted! It stays open for ${LOBBY_HOURS} hours.`
              : `Challenge sent! It stays open for ${LOBBY_HOURS} hours.`,
          ok: true,
        });
        await loadDuels();
      }
    );

  const handleRematch = (d: DuelRow) =>
    handleCreate({
      kind: "Individual",
      // Sprints used to show every problem at once, which is what a lockout does.
      mode: d.mode === "SPRINT" && !d.minutesPerProblem ? "LOCKOUT" : d.mode,
      problemCount: d.problemCount,
      durationMinutes: d.durationMinutes,
      minutesPerProblem: d.minutesPerProblem,
      freezeMinutes: d.freezeMinutes,
      ratingMin: d.ratingMin,
      ratingMax: d.ratingMax,
      sinceYear: d.sinceYear,
      tags: d.tags,
      avoidTags: d.avoidTags,
      customProblems: [],
      pick: null,
      opponentId: d.challengerId === data?.currentUser.id ? d.opponentId : d.challengerId,
    });

  const handleAccept = (duelId: string, pick?: string) =>
    press(`accept:${duelId}`, `/api/duels/${duelId}/accept`, { pick }, "Could not accept duel.", async () => {
      setFeedback({ text: "Duel started. The clock is running!", ok: true });
      await loadDuels();
    });

  const handleCancel = (duelId: string, forfeit = false) =>
    press(`cancel:${duelId}`, `/api/duels/${duelId}/cancel`, { forfeit }, "Could not cancel duel.", async (json) => {
      // Called off by its own player, so there is nothing to tell them about it.
      if (waitingDuelRef.current === duelId) waitingDuelRef.current = null;
      setFeedback({
        text: json.forfeited
          ? "You gave up. This duel counts as a loss."
          : data?.incomingChallenges.some((d) => d.id === duelId)
            ? "Challenge declined."
            : "Duel cancelled.",
        ok: true,
        // Neither a success nor a failure: he asked for it.
        quiet: json.forfeited,
      });
      await loadDuels();
    });

  const handleSync = (duelId: string) =>
    press(`sync:${duelId}`, `/api/duels/${duelId}/sync`, {}, "Could not check Codeforces solves.", async (json) => {
      // A finished duel needs no message: its result takes the place of the match.
      if (!json.completed) {
        setFeedback({
          text:
            json.newlySolvedCount > 0
              ? `${json.newlySolvedCount} new Accepted ${json.newlySolvedCount === 1 ? "solve" : "solves"}!`
              : json.checked
                ? "Checked Codeforces — no new Accepted solves yet. Keep coding!"
                : "Codeforces was asked moments ago. Your next check comes by itself.",
          ok: true,
        });
      }
      await loadDuels();
    });

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center rounded-2xl border border-gray-200/90 bg-white/95 p-14 text-xs text-muted-foreground dark:border-zinc-800 dark:bg-zinc-900/90">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-500" />
        Loading Duels Arena…
      </div>
    );
  }

  // Without an answer nothing below is known, not even whether the visitor may play.
  if (!data) {
    return (
      <EmptyState
        icon={Swords}
        title="The duels could not be loaded."
        hint="It tries again by itself every few seconds."
        className="rounded-2xl border border-gray-200/90 bg-white/95 p-14 dark:border-zinc-800 dark:bg-zinc-900/90"
      >
        <Button type="button" variant="outline" size="sm" onClick={() => void Promise.all([loadDuels(), loadStandings()])}>
          Try again
        </Button>
      </EmptyState>
    );
  }

  const verified = data.currentUser.isVerified;
  const myDuel = data.myDuel;
  const result = !myDuel && data.myResult && data.myResult.duel.id !== closedResultId ? data.myResult : null;
  const record = standings?.record;
  /** An empty list says why; a list that never arrived does not pretend to be empty. */
  const nothing = (title: string, hint: string) =>
    standings
      ? { title, hint }
      : { title: "This list could not be loaded.", hint: "It tries again by itself every few seconds." };
  const myTier = getDuelRankTier(data.currentUser.duelRating);
  const { openLobby, incomingChallenges, liveArena } = data;
  const liveSpectateDuels = liveArena.filter((d) => d.id !== myDuel?.id);
  const recentDuels = standings?.recentDuels ?? [];
  const arenaBadgeCount = openLobby.length + liveSpectateDuels.length;

  return (
    <div className="space-y-5 font-sans">
      {/* Slim Frosted Arena Header */}
      <header className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-200/80 bg-sky-50 text-sky-600 dark:border-cyan-500/30 dark:bg-cyan-950/50 dark:text-cyan-300">
                <Swords className="h-4 w-4" aria-hidden="true" />
              </div>
              <h1 className="text-lg font-bold tracking-tight text-gray-900 dark:text-gray-50 sm:text-xl">
                Codeforces Duels
              </h1>
            </div>
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Live unsolved Codeforces problems with automatic verdict sync.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLiveEnabled((v) => !v)}
              aria-pressed={liveEnabled}
              title={
                liveEnabled
                  ? "Live auto-updates active on this page — click to pause"
                  : "Live updates paused — click to resume"
              }
              className={cn(
                "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-bold transition-colors cursor-pointer",
                liveEnabled
                  ? "border-emerald-300/80 bg-emerald-50/90 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-gray-300 bg-gray-100 text-gray-600 hover:bg-gray-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400"
              )}
            >
              <span className="relative flex h-2 w-2">
                {liveEnabled && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={cn(
                    "relative inline-flex h-2 w-2 rounded-full",
                    liveEnabled ? "bg-emerald-500" : "bg-gray-400 dark:bg-zinc-500"
                  )}
                />
              </span>
              {liveEnabled ? "Live" : "Paused"}
            </button>

            {verified && (
              <Button
                type="button"
                variant="primaryBlue"
                size="sm"
                onClick={() => setMobileLauncherOpen((v) => !v)}
                className="h-8 gap-1.5 text-xs font-bold lg:hidden"
              >
                <Plus className="h-3.5 w-3.5" />
                New Duel
              </Button>
            )}
          </div>
        </div>

        {/* Compact Metric Strip */}
        <div className="grid grid-cols-2 divide-x divide-y divide-gray-200/80 border-t border-gray-200/80 bg-gray-50/70 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/40 sm:grid-cols-[1.5fr_1fr_1fr_1fr] sm:divide-y-0">
          <div className="px-4 py-2.5 sm:px-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Duel Rank
            </p>
            <div className="mt-1">
              <DuelRankCard rating={data.currentUser.duelRating} />
            </div>
          </div>
          <div className="px-4 py-2.5 sm:px-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Your Record
            </p>
            <p className="mt-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm">
              {record ? (
                <>
                  <span className="text-emerald-700 dark:text-emerald-400">{record.wins}W</span>
                  <span className="mx-1 text-gray-300 dark:text-zinc-600">·</span>
                  <span className="text-rose-700 dark:text-rose-400">{record.losses}L</span>
                  {record.draws > 0 && (
                    <>
                      <span className="mx-1 text-gray-300 dark:text-zinc-600">·</span>
                      <span className="text-gray-600 dark:text-zinc-300">{record.draws}D</span>
                    </>
                  )}
                </>
              ) : (
                "—"
              )}
            </p>
          </div>
          <div className="px-4 py-2.5 sm:px-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Live Matches
            </p>
            <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-gray-900 dark:text-gray-100 sm:text-sm">
              {liveArena.length}
            </p>
          </div>
          <div className="px-4 py-2.5 sm:px-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Verified Players
            </p>
            <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-gray-900 dark:text-gray-100 sm:text-sm">
              {standings ? verifiedPlayers.length : "—"}
            </p>
          </div>
        </div>
      </header>

      {/* Unverified Notice (Mobile & Top Visibility) */}
      {!verified && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-amber-300/80 bg-amber-50/90 p-3.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100 sm:flex-row sm:items-center lg:hidden">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <span>
              <strong>Verify your Codeforces handle</strong> to create or accept 1v1 Duels.
            </span>
          </div>
          <Button asChild size="sm" variant="primaryBlue" className="shrink-0 text-xs font-bold">
            <Link href="/settings" className="cf-nav-tab">
              Verify in Settings
            </Link>
          </Button>
        </div>
      )}

      {feedback && (
        <Toast
          variant={feedback.quiet ? "info" : feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Toast>
      )}

      {/* Pinned Priority Zone: Incoming Direct Challenges */}
      {incomingChallenges.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-amber-300/90 bg-white/95 shadow-sm dark:border-amber-500/45 dark:bg-zinc-900/90">
          <div className="flex items-center justify-between border-b border-amber-200/80 bg-amber-50/80 px-4 py-2.5 dark:border-amber-500/25 dark:bg-amber-950/35 sm:px-5">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
              <Swords className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
              Incoming Challenges ({incomingChallenges.length})
            </h2>
          </div>
          <div className="divide-y divide-gray-100 dark:divide-zinc-800">
            {incomingChallenges.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold text-gray-900 dark:text-gray-100">
                    {d.challenger.name} challenged you to {DUEL_RULES[d.mode].label}
                  </p>
                  <p className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                    {duelFacts(d)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => handleCancel(d.id)}
                    className="h-8 text-xs"
                  >
                    Decline
                  </Button>
                  <AcceptDuel
                    duel={d}
                    busy={busyAction === `accept:${d.id}`}
                    disabled={busyAction !== null || !verified}
                    onAccept={handleAccept}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pinned Priority Zone: Your Active / Waiting Duel */}
      {myDuel && (
        <div ref={myDuelRef} className="scroll-mt-20">
          <DuelMatchCard
            duel={myDuel}
            nowMs={nowMs}
            isParticipant
            isSyncing={busyAction === `sync:${myDuel.id}`}
            isCancelling={busyAction === `cancel:${myDuel.id}`}
            onSync={handleSync}
            onCancel={handleCancel}
          />
        </div>
      )}

      {/* Pinned Priority Zone: The Result of Your Last Duel */}
      {result && (
        <div ref={resultRef} className="scroll-mt-20">
          <DuelMatchCard
            duel={result.duel}
            nowMs={nowMs}
            isParticipant
            result={{
              viewerId: data.currentUser.id,
              xp: result.xp,
              rematching: busyAction === "create",
              onRematch: result.duel.rated ? () => handleRematch(result.duel) : undefined,
              onClose: () => closeResult(result.duel.id),
            }}
          />
        </div>
      )}

      {/* Pinned Priority Zone: Your Team Duel, and the one opened from the list or a link */}
      {teamDuels.shown.map((id) => (
        <TeamDuelRoom key={id} duelId={id} onChanged={teamDuels.reload} onClose={() => teamDuels.close(id)} />
      ))}

      {/* Mobile Collapsible Quick-Launch */}
      <div ref={mobileLauncherRef} className="lg:hidden">
        {mobileLauncherOpen && (
          <DuelQuickLaunch
            verified={verified}
            who={who}
            onWhoChange={setWho}
            playing={{ Individual: myDuel?.status ?? null, Teams: teamDuels.playing }}
            opponents={opponents}
            opponentId={opponentId}
            onOpponentIdChange={setOpponentId}
            busy={busyAction === "create"}
            onSubmit={handleCreate}
            onCloseMobile={() => setMobileLauncherOpen(false)}
          />
        )}
      </div>

      {/* Main 2-Column Split Workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left Column: Segmented Tabbed Arena */}
        <div className="min-w-0 space-y-4">
          {/* Segmented Tab Bar */}
          <div
            role="tablist"
            aria-label="Duels Arena views"
            className="grid w-full grid-cols-2 items-center gap-1 rounded-xl border border-gray-200/90 bg-gray-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-900/90 sm:inline-flex sm:w-auto"
          >
            {(
              [
                { id: "arena" as ArenaTab, label: "Arena", count: arenaBadgeCount, icon: Radio },
                { id: "rankings" as ArenaTab, label: "Rankings", count: rankings.length, icon: Award },
                { id: "players" as ArenaTab, label: "Players", count: verifiedPlayers.length, icon: Users },
                { id: "history" as ArenaTab, label: "History", count: recentDuels.length, icon: History },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold transition-all sm:gap-1.5 sm:px-3 cursor-pointer",
                    selected
                      ? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200/80 dark:bg-zinc-800 dark:text-gray-50 dark:ring-zinc-700"
                      : "text-gray-600 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 font-mono text-[10px] font-bold tabular-nums",
                      selected
                        ? "bg-sky-100 text-sky-700 dark:bg-cyan-500/20 dark:text-cyan-200"
                        : "bg-gray-200/80 text-gray-600 dark:bg-zinc-800 dark:text-zinc-400"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: Lobby & Live Arena */}
          {activeTab === "arena" && (
            <div className="space-y-4">
              <TeamDuelList
                duels={teamDuels.duels}
                shown={teamDuels.shown}
                canCreate={verified && !teamDuels.playing}
                onOpen={teamDuels.open}
                onCreate={() => openLauncher("Teams")}
              />

              {/* Open Lobby */}
              <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
                <div className="flex items-center justify-between border-b border-gray-200/80 bg-gray-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50 sm:px-5">
                  <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
                    <Users className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" />
                    Open Lobby ({openLobby.length})
                  </h2>
                </div>

                <div className="p-4">
                  {openLobby.length === 0 ? (
                    <EmptyState
                      icon={Swords}
                      title="No open challenges right now"
                      hint="Post an open lobby so a teammate can jump in."
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {openLobby.map((d) => (
                        <div
                          key={d.id}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl border border-gray-200/90 bg-gray-50/40 p-3.5 transition-colors hover:border-sky-300 dark:border-zinc-800 dark:bg-zinc-950/30 dark:hover:border-cyan-400/40",
                            d.mode === "FREESTYLE" && "flex-wrap"
                          )}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-gray-900 dark:text-gray-100">
                                {d.challenger.name}
                              </span>
                              <StatusPill color={MODE_COLOR[d.mode]}>{DUEL_RULES[d.mode].label}</StatusPill>
                            </div>
                            <p className="truncate font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                              @{d.challenger.cfHandle} · {duelFacts(d)}
                            </p>
                          </div>
                          <AcceptDuel
                            duel={d}
                            busy={busyAction === `accept:${d.id}`}
                            disabled={busyAction !== null || !verified || Boolean(myDuel)}
                            onAccept={handleAccept}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* Live Arena (Spectating Other Matches) */}
              {liveSpectateDuels.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-1">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    </span>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
                      Live Arena ({liveSpectateDuels.length})
                    </h2>
                  </div>
                  <div className="space-y-4">
                    {liveSpectateDuels.map((duel) => (
                      <DuelMatchCard key={duel.id} duel={duel} nowMs={nowMs} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Duel Elo Rankings Leaderboard */}
          {activeTab === "rankings" && (
            <div className="space-y-4">
              <ol
                aria-label="Arena tiers"
                className="grid grid-cols-4 gap-1 rounded-2xl border border-gray-200/90 bg-white/95 p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90 sm:grid-cols-7"
              >
                {DUEL_RANK_TIERS.map((tier) => {
                  const mine = tier.id === myTier.id;
                  return (
                    <li
                      key={tier.id}
                      aria-current={mine ? "true" : undefined}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-center",
                        mine && "bg-gray-500/10 dark:bg-white/[0.07]"
                      )}
                    >
                      <DuelRankCrest tier={tier.id} size={38} aligned />
                      <span className={cn("text-[11px] font-bold leading-tight", tier.textClass)}>{tier.name}</span>
                      <span className="text-[11px] tabular-nums leading-tight text-gray-500 dark:text-zinc-400">
                        {tier.minRating === 0 ? `<${(tier.maxRating ?? 0) + 1}` : `${tier.minRating}+`}
                      </span>
                    </li>
                  );
                })}
              </ol>

              <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
                <div className="flex items-center justify-between border-b border-gray-200/80 bg-gray-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50 sm:px-5">
                  <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
                    <Award className="h-3.5 w-3.5 text-amber-500" />
                    Duel Elo Standings ({rankings.length})
                  </h2>
                  <span className="font-mono text-[10px] text-gray-500 dark:text-zinc-400">
                    Starts 1200 · K=32
                  </span>
                </div>

                <div className="p-4">
                  {rankings.length === 0 ? (
                    <EmptyState
                      icon={Award}
                      {...nothing(
                        "No ranked duelists yet",
                        "Complete your first 1v1 duel to receive your starting Arena Elo rating."
                      )}
                    />
                  ) : (
                    <div className="divide-y divide-gray-100 dark:divide-zinc-800">
                      {rankings.map((player, idx) => {
                        const tier = getDuelRankTier(player.duelRating);
                        const isMe = player.id === myId;
                        return (
                          <div
                            key={player.id}
                            className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="w-5 shrink-0 text-right text-xs font-bold tabular-nums text-gray-500 dark:text-zinc-400">
                                {idx + 1}
                              </span>
                              <DuelRankCrest tier={tier.id} size={34} aligned />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Link
                                    href={`/profile/${encodeURIComponent(player.username)}`}
                                    className={cn(
                                      "cf-nav-tab truncate text-xs font-bold hover:underline",
                                      displayNameClass(player.username, player.cfRating, player.titleColor)
                                    )}
                                  >
                                    {player.name}
                                  </Link>
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-gray-500 dark:text-zinc-400">
                                  <CfHandleLink
                                    handle={player.cfHandle}
                                    className="text-sky-600 dark:text-cyan-300"
                                  />
                                  <span>
                                    · {player.wins}W-{player.losses}L
                                    {player.draws > 0 ? `-${player.draws}D` : ""}
                                  </span>
                                  {typeof player.duelMaxRating === "number" && (
                                    <span className="hidden sm:inline">· Peak {player.duelMaxRating}</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-3">
                              <p className="text-right leading-tight">
                                <span className={cn("block text-base font-extrabold tabular-nums", tier.textClass)}>
                                  {player.duelRating}
                                </span>
                                <span className={cn("block text-[11px] font-semibold", tier.textClass)}>
                                  {tier.name}
                                </span>
                              </p>
                              {!isMe && verified && !myDuel && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleQuickChallenge(player.id)}
                                  aria-label={`Duel ${player.name}`}
                                  className="h-7 shrink-0 gap-1 px-2.5 text-[11px] font-bold"
                                >
                                  <Swords className="h-3 w-3" />
                                  <span className="hidden sm:inline">Duel</span>
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: Verified on Codeforces Directory */}
          {activeTab === "players" && (
            <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
              <div className="flex flex-col gap-2.5 border-b border-gray-200/80 bg-gray-50/80 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/50 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
                    Verified on Codeforces ({filteredDirectory.length})
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlyRatedPlayers((v) => !v)}
                    className={cn(
                      "h-8 whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer",
                      onlyRatedPlayers
                        ? "border-sky-500 bg-sky-50 text-sky-700 dark:border-cyan-400 dark:bg-cyan-950/40 dark:text-cyan-200"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    )}
                  >
                    Rated only
                  </button>
                  <SearchInput
                    value={directoryQuery}
                    onChange={setDirectoryQuery}
                    placeholder="Search name, @handle, group..."
                    className="w-full sm:w-56"
                    inputClassName="h-8 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="p-4">
                {filteredDirectory.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    {...nothing(
                      "No verified players match",
                      "Try clearing the search or turning off the Rated filter."
                    )}
                  />
                ) : (
                  <div className="grid max-h-[540px] grid-cols-1 gap-2.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
                    {filteredDirectory.map((player) => {
                      const isMe = player.id === myId;
                      const isSelected = opponentId === player.id;
                      return (
                        <div
                          key={player.id}
                          className={cn(
                            "flex items-center justify-between gap-2.5 rounded-xl border p-3 transition-colors",
                            isSelected
                              ? "border-sky-400 bg-sky-50/60 dark:border-cyan-400/60 dark:bg-cyan-950/30"
                              : "border-gray-200/90 bg-gray-50/40 hover:border-sky-300 dark:border-zinc-800 dark:bg-zinc-950/30 dark:hover:border-cyan-400/40"
                          )}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/profile/${encodeURIComponent(player.username)}`}
                                className={cn(
                                  "cf-nav-tab truncate text-xs font-bold hover:underline",
                                  displayNameClass(player.username, player.cfRating, player.titleColor)
                                )}
                              >
                                {player.name}
                              </Link>
                              {isMe && (
                                <span className="rounded bg-sky-100 px-1.5 font-mono text-[9px] font-bold text-sky-700 dark:bg-cyan-500/20 dark:text-cyan-200">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                              <CfHandleLink
                                handle={player.cfHandle}
                                className="text-sky-600 dark:text-cyan-300"
                              />
                              {player.cfRating !== null && (
                                <span className="text-gray-500 dark:text-zinc-400">
                                  · ★ {player.cfRating}
                                </span>
                              )}
                              {typeof player.duelRating === "number" && (
                                <DuelRankBadge rating={player.duelRating} compact />
                              )}
                              {(player.wins > 0 || player.losses > 0) && (
                                <span className="text-emerald-700 dark:text-emerald-400">
                                  · {player.wins}W-{player.losses}L
                                </span>
                              )}
                            </div>
                          </div>

                          {!isMe && verified && !myDuel && (
                            <Button
                              type="button"
                              variant={isSelected ? "primaryBlue" : "outline"}
                              size="sm"
                              onClick={() => handleQuickChallenge(player.id)}
                              className="h-7 shrink-0 gap-1 px-2.5 text-[11px] font-bold"
                            >
                              <Swords className="h-3 w-3" />
                              {isSelected ? "Selected" : "Duel"}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* TAB 3: Recent Duel History */}
          {activeTab === "history" && (
            <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
              <div className="flex items-center justify-between border-b border-gray-200/80 bg-gray-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50 sm:px-5">
                <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
                  <Trophy className="h-3.5 w-3.5 text-amber-500" />
                  Recent Duels ({recentDuels.length})
                </h2>
              </div>

              <div className="p-4">
                {recentDuels.length === 0 ? (
                  <EmptyState
                    icon={Trophy}
                    {...nothing("No completed duels yet", "Finish your first match to appear on the arena log.")}
                  />
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-zinc-800">
                    {recentDuels.map((d) => (
                      <div
                        key={d.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill color={MODE_COLOR[d.mode]}>{DUEL_RULES[d.mode].label}</StatusPill>
                          <span className="font-bold text-gray-900 dark:text-gray-100">
                            {d.challenger.name}
                          </span>
                          <DuelDelta value={d.challengerDelta} />
                          <span className="rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-sky-700 dark:bg-zinc-800 dark:text-cyan-300">
                            {d.challengerScore} – {d.opponentScore}
                          </span>
                          <span className="font-bold text-gray-900 dark:text-gray-100">
                            {d.opponent?.name ?? "Unknown"}
                          </span>
                          <DuelDelta value={d.opponentDelta} />
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          {d.winner ? (
                            <StatusPill color="emerald" icon={<Trophy className="h-2.5 w-2.5" />}>
                              {d.winner.name}
                            </StatusPill>
                          ) : (
                            <StatusPill color="neutral">Draw</StatusPill>
                          )}
                          {d.ending === "forfeit" && (
                            <span className="text-gray-500 dark:text-gray-400">opponent gave up</span>
                          )}
                          {d.penalty && d.solved[0] === d.solved[1] && d.solved[0] > 0 && (
                            <span className="text-gray-500 dark:text-gray-400">
                              {d.penalty[0]}′–{d.penalty[1]}′ penalty
                            </span>
                          )}
                          <span className="text-gray-500 dark:text-gray-400">
                            {d.ownList ? "own list" : `★ ${d.ratingMin}–${d.ratingMax}`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Sticky Quick-Launch Sidebar (Desktop) */}
        <aside className="hidden lg:block lg:sticky lg:top-20">
          <DuelQuickLaunch
            verified={verified}
            who={who}
            onWhoChange={setWho}
            playing={{ Individual: myDuel?.status ?? null, Teams: teamDuels.playing }}
            opponents={opponents}
            opponentId={opponentId}
            onOpponentIdChange={setOpponentId}
            busy={busyAction === "create"}
            onSubmit={handleCreate}
          />
        </aside>
      </div>
    </div>
  );
}

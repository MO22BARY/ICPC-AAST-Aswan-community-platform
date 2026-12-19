// src/components/duels/DuelsArenaClient.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Swords,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { EditorPanel } from "@/components/layout/editor-panel";
import { FormField } from "@/components/forms/form-field";
import {
  DUEL_BRACKETS,
  DUEL_MODE_CONFIG,
  type DuelModeKey,
} from "@/lib/duels";
import { displayNameClass } from "@/lib/community-title";
import { cn } from "@/lib/utils";

interface DuelUser {
  id: string;
  username: string;
  name: string;
  cfHandle: string | null;
  cfRating?: number | null;
  titleColor?: string | null;
}

interface DuelProblemRow {
  id: string;
  order: number;
  points: number;
  contestId: number;
  index: string;
  problemId: string;
  name: string;
  rating: number | null;
  problemUrl: string;
  solvedById: string | null;
  solvedAt: string | null;
}

interface DuelRow {
  id: string;
  mode: DuelModeKey;
  status: "WAITING" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  ratingMin: number;
  ratingMax: number;
  durationMinutes: number;
  challengerId: string;
  opponentId: string | null;
  winnerId: string | null;
  challengerScore: number;
  opponentScore: number;
  startedAt: string | null;
  endsAt: string | null;
  completedAt: string | null;
  createdAt: string;
  challenger: DuelUser;
  opponent: DuelUser | null;
  winner: DuelUser | null;
  problems: DuelProblemRow[];
}

interface DuelsPayload {
  currentUser: { id: string; cfHandle: string | null; isVerified: boolean };
  myDuel: DuelRow | null;
  incomingChallenges: DuelRow[];
  openLobby: DuelRow[];
  liveArena: DuelRow[];
  recentDuels: DuelRow[];
  record: { wins: number; losses: number; draws: number };
  opponents: { id: string; username: string; name: string; cfHandle: string | null }[];
}

function formatTimer(endsAt: string | null, nowMs: number): string {
  if (!endsAt) return "--:--";
  const leftSec = Math.max(0, Math.floor((Date.parse(endsAt) - nowMs) / 1000));
  const mins = Math.floor(leftSec / 60);
  const secs = leftSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function DuelsArenaClient() {
  const [data, setData] = useState<DuelsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Create form state
  const [mode, setMode] = useState<DuelModeKey>("SPRINT");
  const [bracketId, setBracketId] = useState(DUEL_BRACKETS[0].id);
  const [opponentId, setOpponentId] = useState<string>("_open");

  // Live countdown ticker
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadDuels = useCallback(async () => {
    try {
      const res = await fetch("/api/duels", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          text: typeof json.error === "string" ? json.error : "Could not load duels.",
          ok: false,
        });
        return;
      }
      setData(json as DuelsPayload);
    } catch {
      setFeedback({ text: "Could not reach the duels server.", ok: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDuels();
  }, [loadDuels]);

  useEffect(() => {
    if (!data?.myDuel || data.myDuel.status !== "ACTIVE") return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [data?.myDuel]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const bracket = DUEL_BRACKETS.find((b) => b.id === bracketId) ?? DUEL_BRACKETS[0];
    setBusyAction("create");
    setFeedback(null);
    try {
      const res = await fetch("/api/duels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          ratingMin: bracket.ratingMin,
          ratingMax: bracket.ratingMax,
          opponentId: opponentId === "_open" ? null : opponentId,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: json.error || "Could not create duel.", ok: false });
        return;
      }
      setIsCreating(false);
      setFeedback({
        text:
          opponentId === "_open"
            ? "Open lobby duel posted! Waiting for an opponent to accept."
            : "Challenge sent! Waiting for your opponent to accept.",
        ok: true,
      });
      await loadDuels();
    } finally {
      setBusyAction(null);
    }
  };

  const handleAccept = async (duelId: string) => {
    setBusyAction(`accept:${duelId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/duels/${duelId}/accept`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: json.error || "Could not accept duel.", ok: false });
        return;
      }
      setFeedback({
        text: "Duel started! Unsolved Codeforces problems picked — first AC wins!",
        ok: true,
      });
      await loadDuels();
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancel = async (duelId: string) => {
    setBusyAction(`cancel:${duelId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/duels/${duelId}/cancel`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: json.error || "Could not cancel duel.", ok: false });
        return;
      }
      setFeedback({ text: "Duel cancelled.", ok: true });
      await loadDuels();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSync = async (duelId: string) => {
    setBusyAction(`sync:${duelId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/duels/${duelId}/sync`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: json.error || "Could not check Codeforces solves.", ok: false });
        return;
      }
      if (json.completed) {
        setFeedback({
          text: "Duel complete! Final verdicts synced from Codeforces and eligible XP awarded.",
          ok: true,
        });
      } else if (json.newlySolvedCount > 0) {
        setFeedback({
          text: `${json.newlySolvedCount} new Accepted ${
            json.newlySolvedCount === 1 ? "solve" : "solves"
          } locked!`,
          ok: true,
        });
      } else {
        setFeedback({
          text: "Checked Codeforces — no new Accepted solves yet. Keep coding!",
          ok: true,
        });
      }
      await loadDuels();
    } finally {
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white p-12 text-xs text-muted-foreground dark:border-zinc-800 dark:bg-zinc-900">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-500" />
        Loading Duels Arena…
      </div>
    );
  }

  const verified = Boolean(data?.currentUser?.isVerified);
  const myDuel = data?.myDuel ?? null;
  const record = data?.record ?? { wins: 0, losses: 0, draws: 0 };

  return (
    <div className="space-y-5 font-sans">
      {/* Arena Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Swords className="h-5 w-5 text-sky-600 dark:text-cyan-300" aria-hidden="true" />
            <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100 sm:text-2xl">
              1v1 Codeforces Duels
            </h1>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <span className="rounded-full border border-emerald-300/70 bg-emerald-50/80 px-2.5 py-0.5 font-bold text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-950/40 dark:text-emerald-300">
                {record.wins}W
              </span>
              <span className="rounded-full border border-rose-300/70 bg-rose-50/80 px-2.5 py-0.5 font-bold text-rose-700 dark:border-rose-400/35 dark:bg-rose-950/40 dark:text-rose-300">
                {record.losses}L
              </span>
              {record.draws > 0 && (
                <span className="rounded-full border border-gray-300/70 bg-gray-100/80 px-2.5 py-0.5 font-bold text-gray-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {record.draws}D
                </span>
              )}
            </div>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Live unsolved Codeforces problems judged by Codeforces. Winner earns <strong>+15 XP</strong>, participant earns <strong>+5 XP</strong> (max 2 rewarded duels/day, 1 per opponent/day).
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadDuels}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {verified && !myDuel && !isCreating && (
            <Button
              type="button"
              variant="primaryBlue"
              size="sm"
              onClick={() => setIsCreating(true)}
              className="gap-1.5 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              New Duel
            </Button>
          )}
        </div>
      </div>

      {!verified && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-amber-300/80 bg-amber-50/90 p-4 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <span>
              <strong>Verify your Codeforces handle</strong> to create or accept 1v1 Duels (Codeforces verifies every Accepted verdict).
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
        <AlertBanner
          variant={feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.text}
        </AlertBanner>
      )}

      {/* Collapsible Create Duel Drawer */}
      {isCreating && (
        <EditorPanel
          title="Launch a 1v1 Codeforces Duel"
          accent="sky"
          onClose={() => setIsCreating(false)}
        >
          <form onSubmit={handleCreate} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(["SPRINT", "LOCKOUT"] as DuelModeKey[]).map((key) => {
                const cfg = DUEL_MODE_CONFIG[key];
                const active = mode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMode(key)}
                    className={cn(
                      "rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                      active
                        ? "border-sky-500 bg-sky-50/70 ring-1 ring-sky-400/50 dark:border-cyan-400 dark:bg-cyan-950/30"
                        : "border-gray-200 bg-white hover:border-sky-300 dark:border-zinc-800 dark:bg-zinc-900/60"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-900 dark:text-gray-100">{cfg.label}</span>
                      <StatusPill color={key === "LOCKOUT" ? "amber" : "sky"}>
                        {cfg.durationMinutes} min
                      </StatusPill>
                    </div>
                    <p className="mt-1 text-[11px] text-gray-500 dark:text-zinc-400">
                      {cfg.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Problem Rating Bracket">
                <Select value={bracketId} onValueChange={setBracketId}>
                  <SelectTrigger className="h-9 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DUEL_BRACKETS.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Opponent">
                <Select value={opponentId} onValueChange={setOpponentId}>
                  <SelectTrigger className="h-9 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_open">Open Lobby (anyone verified can join)</SelectItem>
                    {(data?.opponents ?? []).map((opp) => (
                      <SelectItem key={opp.id} value={opp.id}>
                        {opp.name} (@{opp.cfHandle ?? opp.username})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <div className="flex justify-end gap-2 border-t border-gray-100 pt-3 dark:border-zinc-800">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsCreating(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primaryBlue"
                size="sm"
                disabled={busyAction === "create"}
                className="gap-1.5 font-bold"
              >
                {busyAction === "create" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Swords className="h-3.5 w-3.5" />
                )}
                Create Duel
              </Button>
            </div>
          </form>
        </EditorPanel>
      )}

      {/* Active or Waiting My Duel Card */}
      {myDuel && (
        <section className="space-y-4 rounded-2xl border-2 border-sky-400/70 bg-white p-5 shadow-md dark:border-cyan-400/50 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill color={myDuel.status === "ACTIVE" ? "emerald" : "amber"}>
                {myDuel.status === "ACTIVE" ? "LIVE DUEL" : "WAITING FOR OPPONENT"}
              </StatusPill>
              <StatusPill color="sky">{DUEL_MODE_CONFIG[myDuel.mode].label}</StatusPill>
              <span className="font-mono text-xs text-gray-500 dark:text-zinc-400">
                Rating {myDuel.ratingMin}–{myDuel.ratingMax}
              </span>
            </div>

            {myDuel.status === "ACTIVE" ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/70 bg-sky-50 px-3 py-1 font-mono text-sm font-extrabold text-sky-700 dark:border-cyan-400/40 dark:bg-cyan-950/50 dark:text-cyan-200">
                  <Clock className="h-3.5 w-3.5" />
                  {formatTimer(myDuel.endsAt, nowMs)}
                </span>
                <Button
                  type="button"
                  variant="primaryBlue"
                  size="sm"
                  disabled={busyAction === `sync:${myDuel.id}`}
                  onClick={() => handleSync(myDuel.id)}
                  className="gap-1.5 font-bold"
                >
                  {busyAction === `sync:${myDuel.id}` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Zap className="h-3.5 w-3.5" />
                  )}
                  Check Solves
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyAction === `cancel:${myDuel.id}`}
                onClick={() => handleCancel(myDuel.id)}
                className="gap-1.5 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400"
              >
                <X className="h-3.5 w-3.5" />
                Cancel Challenge
              </Button>
            )}
          </div>

          {/* VS Scoreboard Banner */}
          <div className="grid grid-cols-1 items-center gap-3 rounded-xl border border-gray-200/80 bg-gray-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/40 sm:grid-cols-[1fr_auto_1fr]">
            <div className="flex items-center justify-between sm:justify-start sm:gap-4">
              <div>
                <Link
                  href={`/profile/${encodeURIComponent(myDuel.challenger.username)}`}
                  className={cn(
                    "cf-nav-tab text-sm font-extrabold hover:underline",
                    displayNameClass(
                      myDuel.challenger.username,
                      myDuel.challenger.cfRating,
                      myDuel.challenger.titleColor
                    )
                  )}
                >
                  {myDuel.challenger.name}
                </Link>
                <p className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                  @{myDuel.challenger.cfHandle}
                </p>
              </div>
              <span className="font-mono text-2xl font-black text-sky-700 dark:text-cyan-300 sm:ml-auto">
                {myDuel.challengerScore}
              </span>
            </div>

            <div className="text-center font-mono text-xs font-black tracking-widest text-amber-500">
              VS
            </div>

            <div className="flex items-center justify-between sm:flex-row-reverse sm:gap-4">
              <div className="sm:text-right">
                {myDuel.opponent ? (
                  <>
                    <Link
                      href={`/profile/${encodeURIComponent(myDuel.opponent.username)}`}
                      className={cn(
                        "cf-nav-tab text-sm font-extrabold hover:underline",
                        displayNameClass(
                          myDuel.opponent.username,
                          myDuel.opponent.cfRating,
                          myDuel.opponent.titleColor
                        )
                      )}
                    >
                      {myDuel.opponent.name}
                    </Link>
                    <p className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                      @{myDuel.opponent.cfHandle}
                    </p>
                  </>
                ) : (
                  <p className="text-sm font-semibold italic text-gray-400">
                    Waiting in Open Lobby…
                  </p>
                )}
              </div>
              <span className="font-mono text-2xl font-black text-sky-700 dark:text-cyan-300 sm:mr-auto">
                {myDuel.opponentScore}
              </span>
            </div>
          </div>

          {/* Active Duel Problems */}
          {myDuel.problems.length > 0 && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {myDuel.problems.map((prob) => {
                const solver =
                  prob.solvedById === myDuel.challengerId
                    ? myDuel.challenger
                    : prob.solvedById === myDuel.opponentId
                      ? myDuel.opponent
                      : null;
                return (
                  <div
                    key={prob.id}
                    className={cn(
                      "flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors",
                      solver
                        ? "border-emerald-400/70 bg-emerald-50/60 dark:border-emerald-500/40 dark:bg-emerald-950/25"
                        : "border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/70"
                    )}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <StatusPill color={solver ? "emerald" : "amber"} className="font-mono">
                          {prob.points} pts
                        </StatusPill>
                        {prob.rating && (
                          <span className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                            ★ {prob.rating}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                        {prob.problemId} — {prob.name}
                      </h3>
                    </div>

                    {solver ? (
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        Locked by {solver.name}
                      </div>
                    ) : (
                      <Button asChild size="sm" variant="primaryBlue" className="w-full gap-1.5 text-xs font-bold">
                        <a
                          href={prob.problemUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cf-nav-tab"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Solve on Codeforces
                        </a>
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Incoming Direct Challenges */}
      {(data?.incomingChallenges?.length ?? 0) > 0 && (
        <section className="space-y-3 rounded-2xl border border-amber-300/80 bg-white p-4 dark:border-amber-500/40 dark:bg-zinc-900 sm:p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-gray-100">
            <Swords className="h-4 w-4 text-amber-500" />
            Direct Challenges for You ({data!.incomingChallenges.length})
          </h2>
          <div className="space-y-2">
            {data!.incomingChallenges.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 p-3.5 dark:border-zinc-800"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-gray-900 dark:text-gray-100">
                    {d.challenger.name} challenged you to {DUEL_MODE_CONFIG[d.mode].label}
                  </p>
                  <p className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                    Rating {d.ratingMin}–{d.ratingMax} · {d.durationMinutes} min
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => handleCancel(d.id)}
                  >
                    Decline
                  </Button>
                  <Button
                    type="button"
                    variant="primaryBlue"
                    size="sm"
                    disabled={busyAction !== null || !verified}
                    onClick={() => handleAccept(d.id)}
                    className="gap-1.5 font-bold"
                  >
                    {busyAction === `accept:${d.id}` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Swords className="h-3.5 w-3.5" />
                    )}
                    Accept Duel
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Open Lobby */}
      <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-gray-100">
            <Users className="h-4 w-4 text-sky-600 dark:text-cyan-300" />
            Open Lobby ({data?.openLobby.length ?? 0})
          </h2>
        </div>

        {(data?.openLobby.length ?? 0) === 0 ? (
          <EmptyState
            icon={Swords}
            title="No open challenges right now"
            hint="Click New Duel to open a Sprint or Lockout lobby for teammates to join."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data!.openLobby.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-3.5 dark:border-zinc-800"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-bold text-gray-900 dark:text-gray-100">
                      {d.challenger.name}
                    </span>
                    <StatusPill color={d.mode === "LOCKOUT" ? "amber" : "sky"}>
                      {DUEL_MODE_CONFIG[d.mode].label}
                    </StatusPill>
                  </div>
                  <p className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                    @{d.challenger.cfHandle} · ★ {d.ratingMin}–{d.ratingMax} · {d.durationMinutes}m
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primaryBlue"
                  size="sm"
                  disabled={busyAction !== null || !verified || Boolean(myDuel)}
                  onClick={() => handleAccept(d.id)}
                  className="shrink-0 gap-1.5 text-xs font-bold"
                >
                  {busyAction === `accept:${d.id}` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Swords className="h-3.5 w-3.5" />
                  )}
                  Accept
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Completed Duels */}
      <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-gray-100">
          <Trophy className="h-4 w-4 text-amber-500" />
          Recent Duels ({data?.recentDuels.length ?? 0})
        </h2>

        {(data?.recentDuels.length ?? 0) === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No completed duels yet"
            hint="Finish your first Sprint or Lockout match to appear on the arena log."
          />
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-zinc-800">
            {data!.recentDuels.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill color={d.mode === "LOCKOUT" ? "amber" : "sky"}>
                    {d.mode}
                  </StatusPill>
                  <span className="font-bold text-gray-900 dark:text-gray-100">
                    {d.challenger.name}
                  </span>
                  <span className="font-mono font-extrabold text-sky-700 dark:text-cyan-300">
                    {d.challengerScore} – {d.opponentScore}
                  </span>
                  <span className="font-bold text-gray-900 dark:text-gray-100">
                    {d.opponent?.name ?? "Unknown"}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  {d.winner ? (
                    <StatusPill color="emerald" icon={<Trophy className="h-2.5 w-2.5" />}>
                      {d.winner.name}
                    </StatusPill>
                  ) : (
                    <StatusPill color="neutral">Draw</StatusPill>
                  )}
                  <span className="text-gray-400">
                    ★ {d.ratingMin}–{d.ratingMax}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

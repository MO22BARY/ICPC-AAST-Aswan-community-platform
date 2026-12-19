// src/components/duels/DuelsArenaClient.tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { EditorPanel } from "@/components/layout/editor-panel";
import { FormField } from "@/components/forms/form-field";
import { SearchInput } from "@/components/forms/search-input";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import {
  DUEL_BRACKETS,
  DUEL_DURATION_PRESETS,
  DUEL_MODE_CONFIG,
  DUEL_PROBLEM_COUNTS,
  DUEL_RATINGS,
  DUEL_TOPIC_TAGS,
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
  problemCount: number;
  durationMinutes: number;
  tags: string[];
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

interface VerifiedDuelPlayer {
  id: string;
  username: string;
  name: string;
  cfHandle: string;
  cfRating: number | null;
  cfRank: string | null;
  titleColor: string | null;
  group: string | null;
  wins: number;
  losses: number;
  draws: number;
}

interface DuelsPayload {
  currentUser: { id: string; cfHandle: string | null; isVerified: boolean };
  myDuel: DuelRow | null;
  incomingChallenges: DuelRow[];
  openLobby: DuelRow[];
  liveArena: DuelRow[];
  recentDuels: DuelRow[];
  record: { wins: number; losses: number; draws: number };
  opponents: VerifiedDuelPlayer[];
  verifiedPlayers: VerifiedDuelPlayer[];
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
  const [problemCount, setProblemCount] = useState<number>(1);
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [ratingMin, setRatingMin] = useState<number>(800);
  const [ratingMax, setRatingMax] = useState<number>(1000);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [opponentId, setOpponentId] = useState<string>("_open");
  const [opponentQuery, setOpponentQuery] = useState("");
  const [directoryQuery, setDirectoryQuery] = useState("");
  const createSectionRef = useRef<HTMLDivElement>(null);

  const filteredOpponents = useMemo(() => {
    const list = data?.opponents ?? [];
    const q = opponentQuery.trim().toLowerCase();
    if (!q) return list.slice(0, 12);
    return list
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.cfHandle.toLowerCase().includes(q) ||
          (u.group && u.group.toLowerCase().includes(q))
      )
      .slice(0, 12);
  }, [data?.opponents, opponentQuery]);

  const filteredDirectory = useMemo(() => {
    const list = data?.verifiedPlayers ?? [];
    const q = directoryQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.cfHandle.toLowerCase().includes(q) ||
        (u.group && u.group.toLowerCase().includes(q))
    );
  }, [data?.verifiedPlayers, directoryQuery]);

  const selectedOpponent = useMemo(
    () => (data?.opponents ?? []).find((o) => o.id === opponentId) ?? null,
    [data?.opponents, opponentId]
  );

  const handleQuickChallenge = (playerId: string) => {
    setOpponentId(playerId);
    setOpponentQuery("");
    setIsCreating(true);
    setTimeout(() => {
      createSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const handleSelectMode = (nextMode: DuelModeKey) => {
    setMode(nextMode);
    const cfg = DUEL_MODE_CONFIG[nextMode];
    setProblemCount(cfg.problemCount);
    setDurationMinutes(cfg.durationMinutes);
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= 5) return prev;
      return [...prev, tag];
    });
  };

  // Live countdown ticker & real-time arena polling (scoped only to /duels)
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [liveEnabled, setLiveEnabled] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const inFlightRef = useRef(false);
  const syncInFlightRef = useRef(false);
  const expiredSyncedRef = useRef<string | null>(null);

  const loadDuels = useCallback(async (opts?: { silent?: boolean }) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (!opts?.silent) setRefreshing(true);
    try {
      const res = await fetch("/api/duels", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (!opts?.silent) {
          setFeedback({
            text: typeof json.error === "string" ? json.error : "Could not load duels.",
            ok: false,
          });
        }
        return;
      }
      setData(json as DuelsPayload);
    } catch {
      if (!opts?.silent) {
        setFeedback({ text: "Could not reach the duels server.", ok: false });
      }
    } finally {
      inFlightRef.current = false;
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDuels();
  }, [loadDuels]);

  const myDuelId = data?.myDuel?.id ?? null;
  const myDuelStatus = data?.myDuel?.status ?? null;
  const myDuelEndsAt = data?.myDuel?.endsAt ?? null;
  const hasLiveArena = (data?.liveArena?.length ?? 0) > 0;

  // Tick 1s countdown when user has an active duel or any live arena duel is running
  useEffect(() => {
    if (myDuelStatus !== "ACTIVE" && !hasLiveArena) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [myDuelStatus, hasLiveArena]);

  // Adaptive background polling for lobby, challenges, active duel, and live arena
  useEffect(() => {
    if (!liveEnabled) return;
    const intervalMs = myDuelStatus === "WAITING" || myDuelStatus === "ACTIVE" ? 4_000 : 8_000;

    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadDuels({ silent: true });
    };

    const id = setInterval(tick, intervalMs);

    const handleResume = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadDuels({ silent: true });
    };

    window.addEventListener("focus", handleResume);
    document.addEventListener("visibilitychange", handleResume);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
    };
  }, [liveEnabled, myDuelStatus, loadDuels]);

  const syncActiveDuelSilently = useCallback(
    async (duelId: string) => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      try {
        const res = await fetch(`/api/duels/${duelId}/sync`, { method: "POST" });
        if (!res.ok) return; // 429 cooldown or transient CF hiccup — retry next cycle
        const json = await res.json().catch(() => ({}));
        if (json.completed) {
          setFeedback({
            text: "Duel complete! Final verdicts synced from Codeforces and eligible XP awarded.",
            ok: true,
          });
          await loadDuels({ silent: true });
        } else if (json.newlySolvedCount > 0) {
          setFeedback({
            text: `${json.newlySolvedCount} new Accepted ${
              json.newlySolvedCount === 1 ? "solve" : "solves"
            } locked!`,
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

  // Auto-sync active duel verdicts with Codeforces every 15s (respecting 8s server cooldown)
  useEffect(() => {
    if (!liveEnabled || myDuelStatus !== "ACTIVE" || !myDuelId) return;

    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void syncActiveDuelSilently(myDuelId);
    };

    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, [liveEnabled, myDuelStatus, myDuelId, syncActiveDuelSilently]);

  // Auto-finalize active duel the moment its countdown reaches 00:00
  useEffect(() => {
    if (!liveEnabled || myDuelStatus !== "ACTIVE" || !myDuelId || !myDuelEndsAt) return;
    if (nowMs < Date.parse(myDuelEndsAt)) return;
    if (expiredSyncedRef.current === myDuelId) return;
    expiredSyncedRef.current = myDuelId;
    void syncActiveDuelSilently(myDuelId);
  }, [liveEnabled, myDuelStatus, myDuelId, myDuelEndsAt, nowMs, syncActiveDuelSilently]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clampedDuration = Math.max(5, Math.min(180, Math.round(durationMinutes || 30)));
    setBusyAction("create");
    setFeedback(null);
    try {
      const res = await fetch("/api/duels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          problemCount,
          durationMinutes: clampedDuration,
          ratingMin,
          ratingMax: Math.max(ratingMin, ratingMax),
          tags: selectedTags,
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
          <button
            type="button"
            onClick={() => setLiveEnabled((v) => !v)}
            title={
              liveEnabled
                ? "Live auto-updates active on this page — click to pause"
                : "Live updates paused — click to resume"
            }
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold transition-colors cursor-pointer",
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadDuels()}
            disabled={refreshing}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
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
      <div ref={createSectionRef}>
      {isCreating && (
        <EditorPanel
          title="Launch a 1v1 Codeforces Duel"
          accent="sky"
          onClose={() => setIsCreating(false)}
        >
          <form onSubmit={handleCreate} className="space-y-4 text-xs">
            {/* 1. Mode Selection */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(["SPRINT", "LOCKOUT"] as DuelModeKey[]).map((key) => {
                const cfg = DUEL_MODE_CONFIG[key];
                const active = mode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectMode(key)}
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
                        Default {cfg.problemCount}p · {cfg.durationMinutes}m
                      </StatusPill>
                    </div>
                    <p className="mt-1 text-[11px] text-gray-500 dark:text-zinc-400">
                      {cfg.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* 2. Problem Count & Time Limit */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Problems"
                hint={`Point ladder: ${Array.from({ length: problemCount }, (_, i) => (i + 1) * 100).join(" · ")} pts`}
              >
                <div className="flex flex-wrap gap-1.5">
                  {DUEL_PROBLEM_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setProblemCount(n)}
                      className={cn(
                        "h-9 min-w-[40px] rounded-lg border px-3 font-mono text-xs font-bold transition-colors cursor-pointer",
                        problemCount === n
                          ? "border-sky-500 bg-sky-600 text-white dark:border-cyan-400 dark:bg-cyan-500 dark:text-slate-950"
                          : "border-gray-200 bg-white text-gray-700 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </FormField>

              <FormField label="Time Limit (minutes)" hint="Presets or any custom value from 5 to 180 min.">
                <div className="flex flex-wrap items-center gap-1.5">
                  {DUEL_DURATION_PRESETS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDurationMinutes(mins)}
                      className={cn(
                        "h-9 rounded-lg border px-2.5 font-mono text-xs font-bold transition-colors cursor-pointer",
                        durationMinutes === mins
                          ? "border-sky-500 bg-sky-600 text-white dark:border-cyan-400 dark:bg-cyan-500 dark:text-slate-950"
                          : "border-gray-200 bg-white text-gray-700 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      )}
                    >
                      {mins}m
                    </button>
                  ))}
                  <Input
                    type="number"
                    min={5}
                    max={180}
                    step={5}
                    aria-label="Custom minutes"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="h-9 w-20 font-mono text-xs font-bold"
                  />
                </div>
              </FormField>
            </div>

            {/* 3. Custom Rating Range (Min - Max) + Quick Presets */}
            <div className="space-y-2 rounded-xl border border-gray-200/80 bg-gray-50/60 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/35">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-gray-600 dark:text-zinc-300">
                  Problem Rating Range
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {DUEL_BRACKETS.map((b) => {
                    const isPreset = ratingMin === b.ratingMin && ratingMax === b.ratingMax;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setRatingMin(b.ratingMin);
                          setRatingMax(b.ratingMax);
                        }}
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer",
                          isPreset
                            ? "border-sky-500 bg-sky-100 text-sky-800 dark:border-cyan-400/70 dark:bg-cyan-500/20 dark:text-cyan-200"
                            : "border-gray-200 bg-white text-gray-600 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                        )}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <FormField label="Min Rating">
                  <Select
                    value={String(ratingMin)}
                    onValueChange={(v) => {
                      const nextMin = Number(v);
                      setRatingMin(nextMin);
                      if (ratingMax < nextMin) setRatingMax(nextMin);
                    }}
                  >
                    <SelectTrigger className="h-9 font-mono text-xs font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DUEL_RATINGS.map((r) => (
                        <SelectItem key={r} value={String(r)}>
                          ★ {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField label="Max Rating">
                  <Select
                    value={String(ratingMax)}
                    onValueChange={(v) => {
                      const nextMax = Number(v);
                      setRatingMax(nextMax);
                      if (ratingMin > nextMax) setRatingMin(nextMax);
                    }}
                  >
                    <SelectTrigger className="h-9 font-mono text-xs font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DUEL_RATINGS.filter((r) => r >= ratingMin).map((r) => (
                        <SelectItem key={r} value={String(r)}>
                          ★ {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField label="Opponent" className="col-span-2 sm:col-span-1">
                  <div className="space-y-1.5">
                    {selectedOpponent ? (
                      <div className="flex h-9 items-center justify-between gap-2 rounded-lg border border-sky-400/70 bg-sky-50/70 px-2.5 text-xs dark:border-cyan-400/50 dark:bg-cyan-950/40">
                        <span className="truncate font-bold text-sky-900 dark:text-cyan-100">
                          {selectedOpponent.name}{" "}
                          <span className="font-mono font-normal opacity-75">
                            @{selectedOpponent.cfHandle}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpponentId("_open")}
                          aria-label="Switch back to Open Lobby"
                          className="shrink-0 text-sky-700 hover:text-rose-500 dark:text-cyan-200 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <SearchInput
                        value={opponentQuery}
                        onChange={setOpponentQuery}
                        placeholder="Open Lobby (or search opponent...)"
                        inputClassName="h-9 rounded-lg text-xs"
                      />
                    )}
                    {!selectedOpponent && opponentQuery.trim().length > 0 && (
                      <div className="max-h-40 overflow-y-auto rounded-lg border border-gray-200 bg-white divide-y divide-gray-100 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:divide-zinc-800">
                        {filteredOpponents.length === 0 ? (
                          <p className="px-2.5 py-2 text-[11px] text-gray-400">
                            No verified player matches &ldquo;{opponentQuery}&rdquo;.
                          </p>
                        ) : (
                          filteredOpponents.map((opp) => (
                            <button
                              key={opp.id}
                              type="button"
                              onClick={() => {
                                setOpponentId(opp.id);
                                setOpponentQuery("");
                              }}
                              className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-sky-50 dark:hover:bg-zinc-800 cursor-pointer"
                            >
                              <span className="min-w-0 truncate">
                                <span className="font-bold text-gray-900 dark:text-gray-100">
                                  {opp.name}
                                </span>{" "}
                                <span className="font-mono text-[10px] text-gray-500 dark:text-zinc-400">
                                  @{opp.cfHandle}
                                </span>
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-sky-600 dark:text-cyan-300">
                                {opp.cfRating ? `★ ${opp.cfRating}` : "Unrated"}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </FormField>
              </div>
            </div>

            {/* 4. Optional Codeforces Topic Tags */}
            <FormField
              label={`Topic Tags (optional${selectedTags.length > 0 ? ` · ${selectedTags.length}/5 selected` : " · Any topic"})`}
              hint="Leave empty for all topics, or pick up to 5 Codeforces tags."
            >
              <div className="flex flex-wrap gap-1.5">
                {DUEL_TOPIC_TAGS.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer",
                        active
                          ? "border-amber-400 bg-amber-100 text-amber-900 dark:border-amber-400/70 dark:bg-amber-500/20 dark:text-amber-200"
                          : "border-gray-200 bg-white text-gray-600 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      )}
                    >
                      #{tag}
                    </button>
                  );
                })}
                {selectedTags.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedTags([])}
                    className="rounded-full px-2 py-1 text-[11px] font-semibold text-gray-400 hover:text-rose-500 cursor-pointer"
                  >
                    Clear tags
                  </button>
                )}
              </div>
            </FormField>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3 dark:border-zinc-800">
              <span className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                {problemCount} {problemCount === 1 ? "problem" : "problems"} · ★ {ratingMin}–{ratingMax} · {durationMinutes} min
                {selectedTags.length > 0 ? ` · ${selectedTags.map((t) => `#${t}`).join(" ")}` : ""}
              </span>
              <div className="flex items-center gap-2">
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
            </div>
          </form>
        </EditorPanel>
      )}
      </div>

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
                {myDuel.problemCount}p · ★ {myDuel.ratingMin}–{myDuel.ratingMax} · {myDuel.durationMinutes}m
                {myDuel.tags?.length > 0 ? ` · ${myDuel.tags.map((t) => `#${t}`).join(" ")}` : ""}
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
                    {d.problemCount}p · ★ {d.ratingMin}–{d.ratingMax} · {d.durationMinutes} min
                    {d.tags?.length > 0 ? ` · ${d.tags.map((t) => `#${t}`).join(" ")}` : ""}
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
                    @{d.challenger.cfHandle} · {d.problemCount}p · ★ {d.ratingMin}–{d.ratingMax} · {d.durationMinutes}m
                    {d.tags?.length > 0 ? ` · ${d.tags.map((t) => `#${t}`).join(" ")}` : ""}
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

      {/* Verified Codeforces Players Directory */}
      <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
              Verified on Codeforces ({data?.verifiedPlayers?.length ?? 0})
            </h2>
          </div>
          <SearchInput
            value={directoryQuery}
            onChange={setDirectoryQuery}
            placeholder="Search verified players by name, @handle, or group..."
            className="w-full sm:w-72"
            inputClassName="h-8 rounded-lg text-xs"
          />
        </div>

        {filteredDirectory.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No verified players match your search"
            hint="Try a different name, Codeforces handle, or group."
          />
        ) : (
          <div className="grid max-h-[420px] grid-cols-1 gap-2.5 overflow-y-auto pr-0.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDirectory.map((player) => {
              const isMe = player.id === data?.currentUser?.id;
              return (
                <div
                  key={player.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-gray-200/90 bg-gray-50/40 p-3 transition-colors hover:border-sky-300 dark:border-zinc-800 dark:bg-zinc-950/30 dark:hover:border-cyan-400/40"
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
                        <span className="rounded bg-sky-100 px-1.5 py-0.2 font-mono text-[9px] font-bold text-sky-700 dark:bg-cyan-500/20 dark:text-cyan-200">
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
                      {(player.wins > 0 || player.losses > 0) && (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          · {player.wins}W-{player.losses}L
                        </span>
                      )}
                    </div>
                  </div>

                  {!isMe && verified && !myDuel && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickChallenge(player.id)}
                      className="h-7 shrink-0 gap-1 px-2.5 text-[11px] font-bold hover:border-sky-400 hover:text-sky-700 dark:hover:border-cyan-400 dark:hover:text-cyan-200"
                    >
                      <Swords className="h-3 w-3" />
                      Duel
                    </Button>
                  )}
                </div>
              );
            })}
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

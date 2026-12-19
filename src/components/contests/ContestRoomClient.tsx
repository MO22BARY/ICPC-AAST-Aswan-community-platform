// src/components/contests/ContestRoomClient.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Play,
  Square,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { currentLiveProblemPoints } from "@/lib/contests";
import { displayNameClass } from "@/lib/community-title";
import { cn } from "@/lib/utils";

interface ContestProblemView {
  id: string;
  order: number;
  label: string;
  basePoints: number;
  locked?: boolean;
  problemId?: string;
  name?: string;
  rating?: number | null;
  problemUrl?: string;
}

interface ContestParticipantView {
  id: string;
  rank: number;
  userId: string;
  user: {
    id: string;
    username: string;
    name: string;
    cfHandle: string | null;
    cfRating: number | null;
    titleColor: string | null;
  };
  totalScore: number;
  solvedCount: number;
  submissions: {
    problemId: string;
    solved: boolean;
    pointsEarned: number;
    wrongAttempts: number;
    solveMinute: number | null;
  }[];
}

interface ContestDetailPayload {
  currentUser: {
    id: string;
    cfHandle: string | null;
    isVerified: boolean;
    canManage: boolean;
    joined: boolean;
  };
  contest: {
    id: string;
    title: string;
    description: string | null;
    durationMinutes: number;
    status: "UPCOMING" | "LIVE" | "ENDED" | "CANCELLED";
    startedAt: string | null;
    endsAt: string | null;
    endedAt: string | null;
    xpAwarded: boolean;
    createdBy: { id: string; username: string; name: string };
    problemCount: number;
    problems: ContestProblemView[];
    participants: ContestParticipantView[];
  };
}

function formatHms(endsAt: string | null, nowMs: number): string {
  if (!endsAt) return "--:--:--";
  const leftSec = Math.max(0, Math.floor((Date.parse(endsAt) - nowMs) / 1000));
  const hrs = Math.floor(leftSec / 3600);
  const mins = Math.floor((leftSec % 3600) / 60);
  const secs = leftSec % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ContestRoomClient({ contestId }: { contestId: string }) {
  const [data, setData] = useState<ContestDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const inFlightRef = useRef(false);
  const syncInFlightRef = useRef(false);
  const expiredSyncedRef = useRef(false);

  const loadContest = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        const res = await fetch(`/api/contests/${contestId}`, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (!opts?.silent) setFeedback({ text: json.error || "Could not load contest.", ok: false });
          return;
        }
        setData(json as ContestDetailPayload);
      } catch {
        if (!opts?.silent) setFeedback({ text: "Could not reach the server.", ok: false });
      } finally {
        inFlightRef.current = false;
        setLoading(false);
      }
    },
    [contestId]
  );

  useEffect(() => {
    loadContest();
  }, [loadContest]);

  const status = data?.contest.status ?? null;
  const endsAt = data?.contest.endsAt ?? null;

  // 1s live timer + live decaying problem points ticker
  useEffect(() => {
    if (status !== "LIVE") return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [status]);

  // Live background refresh (5s while UPCOMING/LIVE)
  useEffect(() => {
    if (status !== "UPCOMING" && status !== "LIVE") return;
    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadContest({ silent: true });
    };
    const id = setInterval(tick, 5_000);
    const onFocus = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadContest({ silent: true });
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [status, loadContest]);

  const syncSilently = useCallback(async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    try {
      const res = await fetch(`/api/contests/${contestId}/sync`, { method: "POST" });
      if (res.ok) await loadContest({ silent: true });
    } catch {
      // ignore transient error
    } finally {
      syncInFlightRef.current = false;
    }
  }, [contestId, loadContest]);

  // Auto-sync Codeforces verdicts every 20s while LIVE
  useEffect(() => {
    if (status !== "LIVE") return;
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void syncSilently();
    }, 20_000);
    return () => clearInterval(id);
  }, [status, syncSilently]);

  // Auto-finalize when countdown reaches 00:00:00
  useEffect(() => {
    if (status !== "LIVE" || !endsAt || expiredSyncedRef.current) return;
    if (nowMs >= Date.parse(endsAt)) {
      expiredSyncedRef.current = true;
      void syncSilently();
    }
  }, [status, endsAt, nowMs, syncSilently]);

  const handleAction = async (
    action: "join" | "start" | "end" | "sync",
    successMsg: string
  ) => {
    setBusy(action);
    setFeedback(null);
    try {
      const res = await fetch(`/api/contests/${contestId}/${action}`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: json.error || `Could not ${action} contest.`, ok: false });
        return;
      }
      setFeedback({ text: successMsg, ok: true });
      await loadContest();
    } finally {
      setBusy(null);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-gray-200/90 bg-white/95 p-14 text-xs text-muted-foreground dark:border-zinc-800 dark:bg-zinc-900/90">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-500" />
        Loading Contest Room…
      </div>
    );
  }

  const { contest, currentUser } = data;
  const isLive = contest.status === "LIVE";
  const isUpcoming = contest.status === "UPCOMING";
  const myParticipant = contest.participants.find((p) => p.userId === currentUser.id) ?? null;

  return (
    <div className="space-y-5 font-sans">
      <div>
        <Link
          href="/contests"
          className="cf-nav-tab inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-sky-600 dark:text-zinc-400 dark:hover:text-cyan-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Contests
        </Link>
      </div>

      {/* Live Contest Hero Card */}
      <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 bg-gray-50/90 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-gray-100">
              <span className="relative flex h-2.5 w-2.5">
                {(isLive || isUpcoming) && (
                  <span
                    className={cn(
                      "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
                      isLive ? "bg-emerald-400" : "bg-amber-400"
                    )}
                  />
                )}
                <span
                  className={cn(
                    "relative inline-flex h-2.5 w-2.5 rounded-full",
                    isLive ? "bg-emerald-500" : isUpcoming ? "bg-amber-500" : "bg-gray-400"
                  )}
                />
              </span>
              {isLive ? "Live Round" : isUpcoming ? "Waiting to Start" : "Final Standings"}
            </span>
            <span className="rounded-full border border-gray-200/90 bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-gray-600 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-300">
              {contest.durationMinutes} min · {contest.problemCount} problems
            </span>
            <span className="rounded-full border border-gray-200/90 bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-gray-600 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-300">
              {contest.participants.length} joined
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!currentUser.joined && currentUser.isVerified && (isUpcoming || isLive) && (
              <Button
                type="button"
                variant="primaryBlue"
                size="sm"
                disabled={busy !== null}
                onClick={() => handleAction("join", "You're registered in the contest!")}
                className="h-7 gap-1 px-3 text-xs font-bold"
              >
                {busy === "join" && <Loader2 className="h-3 w-3 animate-spin" />}
                {isLive ? "Join Live" : "Register"}
              </Button>
            )}

            {currentUser.canManage && isUpcoming && (
              <Button
                type="button"
                variant="primaryBlue"
                size="sm"
                disabled={busy !== null}
                onClick={() =>
                  handleAction("start", "Contest started! Problems unlocked and dynamic scoring is live.")
                }
                className="h-7 gap-1 px-3 text-xs font-bold"
              >
                {busy === "start" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                Start Contest
              </Button>
            )}

            {isLive && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy !== null}
                onClick={() => handleAction("sync", "Synced latest verdicts from Codeforces.")}
                className="h-7 gap-1 px-2.5 text-[11px] font-bold"
              >
                {busy === "sync" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Zap className="h-3 w-3 text-sky-600 dark:text-cyan-300" />
                )}
                Sync Now
              </Button>
            )}

            {currentUser.canManage && isLive && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy !== null}
                onClick={() =>
                  handleAction("end", "Contest ended! Final verdicts synced and eligible XP awarded.")
                }
                className="h-7 gap-1 px-2.5 text-[11px] font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400"
              >
                {busy === "end" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Square className="h-3 w-3" />
                )}
                End Contest
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 px-5 py-5 sm:flex-row sm:items-center">
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-50 sm:text-2xl">
              {contest.title}
            </h1>
            {contest.description && (
              <p className="text-xs text-gray-500 dark:text-zinc-400">{contest.description}</p>
            )}
            <p className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
              Dynamic scoring: 100% → 30% floor over {contest.durationMinutes} min · -50 pts per wrong submission
            </p>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              {isLive ? "Time Remaining" : isUpcoming ? "Duration" : "Status"}
            </p>
            <div className="font-mono text-3xl font-bold tracking-tight tabular-nums text-gray-900 dark:text-gray-50 sm:text-4xl">
              {isLive
                ? formatHms(contest.endsAt, nowMs)
                : isUpcoming
                  ? `${contest.durationMinutes}m`
                  : "ENDED"}
            </div>
          </div>
        </div>
      </section>

      {feedback && (
        <AlertBanner
          variant={feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.text}
        </AlertBanner>
      )}

      {/* Problems with Live Decaying Score */}
      <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="flex items-center justify-between border-b border-gray-200/80 bg-gray-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50 sm:px-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
            Problems ({contest.problems.length})
          </h2>
          {isLive && (
            <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              Live values ticking down
            </span>
          )}
        </div>

        <div className="divide-y divide-gray-100 dark:divide-zinc-800">
          {contest.problems.map((prob) => {
            const livePts = isLive
              ? currentLiveProblemPoints({
                  basePoints: prob.basePoints,
                  durationMinutes: contest.durationMinutes,
                  startedAt: contest.startedAt,
                  nowMs,
                })
              : prob.basePoints;
            const pct = Math.max(30, Math.min(100, Math.round((livePts / prob.basePoints) * 100)));
            const mySub = myParticipant?.submissions.find((s) => s.problemId === prob.id) ?? null;

            return (
              <div
                key={prob.id}
                className="flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200/90 bg-gray-50 font-mono text-sm font-bold text-gray-800 dark:border-zinc-700/80 dark:bg-zinc-800/80 dark:text-zinc-100">
                    {prob.label}
                  </span>
                  <div className="min-w-0">
                    {prob.locked ? (
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-400 dark:text-zinc-500">
                        <Lock className="h-3.5 w-3.5" />
                        Unlocks when contest starts
                      </div>
                    ) : (
                      <a
                        href={prob.problemUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cf-nav-tab group inline-flex items-center gap-1.5 text-sm font-bold text-gray-900 hover:text-sky-600 dark:text-gray-100 dark:hover:text-cyan-300"
                      >
                        <span className="truncate">{prob.name}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-50 group-hover:opacity-100" />
                      </a>
                    )}
                    <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                      <span className="font-bold text-sky-700 dark:text-cyan-300">
                        {livePts} / {prob.basePoints} pts
                      </span>
                      {!prob.locked && prob.rating && <span>· ★ {prob.rating}</span>}
                      {isLive && (
                        <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-800 sm:block">
                          <div
                            className="h-full rounded-full bg-sky-500 transition-all duration-1000 dark:bg-cyan-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {mySub?.solved ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/80 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      +{mySub.pointsEarned} pts
                    </span>
                  ) : mySub && mySub.wrongAttempts > 0 ? (
                    <span className="rounded-full border border-rose-300/80 bg-rose-50 px-2.5 py-1 font-mono text-xs font-bold text-rose-600 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-400">
                      -{mySub.wrongAttempts} WA
                    </span>
                  ) : null}
                  {!prob.locked && prob.problemUrl && (
                    <Button asChild variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                      <a
                        href={prob.problemUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cf-nav-tab"
                      >
                        Solve
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Codeforces-Style Live Standings Table */}
      <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="flex items-center justify-between border-b border-gray-200/80 bg-gray-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50 sm:px-5">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            Standings ({contest.participants.length})
          </h2>
          <span className="font-mono text-[10px] text-gray-500 dark:text-zinc-400">
            Auto-sync ~20s
          </span>
        </div>

        {contest.participants.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Users}
              title="No contestants registered yet"
              hint="Verified Codeforces members can click Register above to enter this contest."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200/80 bg-gray-50/50 font-mono text-[11px] text-gray-500 dark:border-zinc-800 dark:bg-zinc-950/30 dark:text-zinc-400">
                  <th className="w-12 px-4 py-2.5 text-center">#</th>
                  <th className="px-3 py-2.5">Contestant</th>
                  <th className="w-24 px-3 py-2.5 text-center">Score</th>
                  {contest.problems.map((p) => (
                    <th key={p.id} className="w-20 px-2 py-2.5 text-center">
                      {p.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
                {contest.participants.map((part) => (
                  <tr
                    key={part.id}
                    className={cn(
                      "transition-colors hover:bg-gray-50/70 dark:hover:bg-zinc-800/40",
                      part.userId === currentUser.id && "bg-sky-50/40 dark:bg-cyan-950/20"
                    )}
                  >
                    <td className="px-4 py-2.5 text-center font-mono font-bold tabular-nums text-gray-600 dark:text-zinc-300">
                      {part.rank}
                    </td>
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/profile/${encodeURIComponent(part.user.username)}`}
                        className={cn(
                          "cf-nav-tab font-bold hover:underline",
                          displayNameClass(part.user.username, part.user.cfRating, part.user.titleColor)
                        )}
                      >
                        {part.user.name}
                      </Link>
                      {part.user.cfHandle && (
                        <span className="ml-1.5 font-mono text-[10px] text-gray-400 dark:text-zinc-500">
                          @{part.user.cfHandle}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono font-extrabold tabular-nums text-gray-900 dark:text-gray-100">
                      {part.totalScore}
                    </td>
                    {contest.problems.map((prob) => {
                      const sub = part.submissions.find((s) => s.problemId === prob.id);
                      return (
                        <td key={prob.id} className="px-1.5 py-2 text-center font-mono">
                          {sub?.solved ? (
                            <div className="inline-flex min-w-[54px] flex-col items-center rounded-lg border border-emerald-200/80 bg-emerald-50/90 px-1.5 py-0.5 leading-tight dark:border-emerald-500/35 dark:bg-emerald-950/45">
                              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                +{sub.pointsEarned}
                              </span>
                              {typeof sub.solveMinute === "number" && (
                                <span className="text-[9px] text-emerald-600/85 dark:text-emerald-400/85">
                                  {sub.solveMinute}&apos;
                                  {sub.wrongAttempts > 0 ? ` (-${sub.wrongAttempts})` : ""}
                                </span>
                              )}
                            </div>
                          ) : sub && sub.wrongAttempts > 0 ? (
                            <span className="inline-flex min-w-[40px] justify-center rounded-lg border border-rose-200/80 bg-rose-50/90 px-1.5 py-1 text-[11px] font-bold text-rose-600 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-400">
                              -{sub.wrongAttempts}
                            </span>
                          ) : (
                            <span className="text-gray-300 dark:text-zinc-700">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

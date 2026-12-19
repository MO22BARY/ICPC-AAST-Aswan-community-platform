// src/components/contests/ContestsHubClient.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Loader2,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { EditorPanel } from "@/components/layout/editor-panel";
import { FormField } from "@/components/forms/form-field";
import { DUEL_RATINGS } from "@/lib/duels";
import { CONTEST_DEFAULT_BASE_POINTS, contestProblemLabel } from "@/lib/contests";
import { cn } from "@/lib/utils";

interface ContestSummary {
  id: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  status: "UPCOMING" | "LIVE" | "ENDED" | "CANCELLED";
  startedAt: string | null;
  endsAt: string | null;
  endedAt: string | null;
  createdAt: string;
  createdBy: { id: string; username: string; name: string };
  problemCount: number;
  participantCount: number;
  joined: boolean;
  myScore: number | null;
  mySolved: number | null;
}

interface ContestsPayload {
  currentUser: {
    id: string;
    cfHandle: string | null;
    isVerified: boolean;
    canCreate: boolean;
  };
  contests: ContestSummary[];
}

interface DraftProblem {
  input: string;
  name?: string;
  rating?: number | null;
  basePoints: number;
}

const DURATION_PRESETS = [60, 90, 120, 150, 180] as const;

export function ContestsHubClient() {
  const router = useRouter();
  const [data, setData] = useState<ContestsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create form state (staff only)
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [problems, setProblems] = useState<DraftProblem[]>([
    { input: "", basePoints: 500 },
    { input: "", basePoints: 1000 },
    { input: "", basePoints: 1500 },
  ]);

  // Auto-pick helper state
  const [pickCount, setPickCount] = useState(4);
  const [pickMin, setPickMin] = useState(800);
  const [pickMax, setPickMax] = useState(1600);
  const [picking, setPicking] = useState(false);

  const loadContests = useCallback(async () => {
    try {
      const res = await fetch("/api/contests", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: json.error || "Could not load contests.", ok: false });
        return;
      }
      setData(json as ContestsPayload);
    } catch {
      setFeedback({ text: "Could not reach the contests server.", ok: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContests();
  }, [loadContests]);

  const handleAutoPick = async () => {
    setPicking(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/contests/pick-problems", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          count: pickCount,
          ratingMin: pickMin,
          ratingMax: Math.max(pickMin, pickMax),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: json.error || "Could not auto-pick problems.", ok: false });
        return;
      }
      setProblems(
        (json.problems as DraftProblem[]).map((p) => ({
          input: p.input,
          name: p.name,
          rating: p.rating ?? null,
          basePoints: p.basePoints,
        }))
      );
      setFeedback({
        text: `Auto-picked ${json.problems.length} Codeforces problems sorted by rating. You can edit any problem or point value.`,
        ok: true,
      });
    } finally {
      setPicking(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = problems.filter((p) => p.input.trim().length > 0);
    if (cleaned.length === 0) {
      setFeedback({ text: "Add at least one Codeforces problem URL or code.", ok: false });
      return;
    }
    setBusyId("create");
    setFeedback(null);
    try {
      const res = await fetch("/api/contests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          durationMinutes: Math.max(15, Math.min(300, Math.round(durationMinutes || 120))),
          problems: cleaned.map((p) => ({
            input: p.input.trim(),
            name: p.name,
            rating: p.rating ?? null,
            basePoints: Math.max(100, Math.min(10000, Math.round(p.basePoints || 500))),
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: json.error || "Could not create contest.", ok: false });
        return;
      }
      setCreating(false);
      setTitle("");
      setDescription("");
      router.push(`/contests/${json.contest.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleJoin = async (contestId: string) => {
    setBusyId(`join:${contestId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/contests/${contestId}/join`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: json.error || "Could not join contest.", ok: false });
        return;
      }
      router.push(`/contests/${contestId}`);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-gray-200/90 bg-white/95 p-14 text-xs text-muted-foreground dark:border-zinc-800 dark:bg-zinc-900/90">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-500" />
        Loading Community Contests…
      </div>
    );
  }

  const verified = Boolean(data?.currentUser?.isVerified);
  const canCreate = Boolean(data?.currentUser?.canCreate);
  const contests = data?.contests ?? [];
  const liveContests = contests.filter((c) => c.status === "LIVE");
  const upcomingContests = contests.filter((c) => c.status === "UPCOMING");
  const endedContests = contests.filter((c) => c.status === "ENDED");

  return (
    <div className="space-y-5 font-sans">
      {/* Header */}
      <header className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-300/80 bg-amber-50 text-amber-600 dark:border-amber-500/35 dark:bg-amber-950/50 dark:text-amber-300">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </div>
              <h1 className="text-lg font-bold tracking-tight text-gray-900 dark:text-gray-50 sm:text-xl">
                Community Contests (Gyms)
              </h1>
            </div>
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Live Codeforces rounds with dynamic decaying problem points (100% → 30% floor, -50/WA). Top 3 earn <strong>+20 XP</strong>, solvers earn <strong>+10 XP</strong>.
            </p>
          </div>

          {canCreate && (
            <Button
              type="button"
              variant="primaryBlue"
              size="sm"
              onClick={() => setCreating((v) => !v)}
              className="h-8 shrink-0 gap-1.5 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              {creating ? "Close Builder" : "Create Contest"}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-3 divide-x divide-gray-200/80 border-t border-gray-200/80 bg-gray-50/70 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/40">
          <div className="px-4 py-2.5 sm:px-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Live Now
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {liveContests.length}
            </p>
          </div>
          <div className="px-4 py-2.5 sm:px-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Upcoming
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-amber-600 dark:text-amber-300">
              {upcomingContests.length}
            </p>
          </div>
          <div className="px-4 py-2.5 sm:px-5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Completed
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100">
              {endedContests.length}
            </p>
          </div>
        </div>
      </header>

      {!verified && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-amber-300/80 bg-amber-50/90 p-3.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <span>
              <strong>Verify your Codeforces handle</strong> to enter and compete in Community Contests.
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

      {/* Staff Contest Builder */}
      {canCreate && creating && (
        <EditorPanel
          title="Create a Community Contest (Gym)"
          accent="sky"
          onClose={() => setCreating(false)}
        >
          <form onSubmit={handleCreate} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Contest Title">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Winter Camp Round #1 (Div. 2)"
                  required
                  minLength={3}
                  maxLength={120}
                  className="h-9 text-xs"
                />
              </FormField>

              <FormField label="Duration (minutes)">
                <div className="flex flex-wrap items-center gap-1.5">
                  {DURATION_PRESETS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDurationMinutes(m)}
                      className={cn(
                        "h-9 rounded-lg border px-2.5 font-mono text-xs font-bold transition-colors cursor-pointer",
                        durationMinutes === m
                          ? "border-sky-500 bg-sky-600 text-white dark:border-cyan-400 dark:bg-cyan-500 dark:text-slate-950"
                          : "border-gray-200 bg-white text-gray-700 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      )}
                    >
                      {m}m
                    </button>
                  ))}
                  <Input
                    type="number"
                    min={15}
                    max={300}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 0)}
                    className="h-9 w-20 font-mono text-xs font-bold"
                  />
                </div>
              </FormField>
            </div>

            <FormField label="Description (optional)">
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Topics covered, rules, or announcement notes..."
                maxLength={500}
                className="h-9 text-xs"
              />
            </FormField>

            {/* Auto-pick bar */}
            <div className="flex flex-wrap items-end gap-2 rounded-xl border border-sky-200/80 bg-sky-50/60 p-3 dark:border-cyan-500/30 dark:bg-cyan-950/25">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-800 dark:text-cyan-200">
                  Count
                </span>
                <Select value={String(pickCount)} onValueChange={(v) => setPickCount(Number(v))}>
                  <SelectTrigger className="h-8 w-20 font-mono text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <SelectItem key={n} value={String(n)} className="font-mono text-xs">
                        {n}p
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-800 dark:text-cyan-200">
                  Min Rating
                </span>
                <Select
                  value={String(pickMin)}
                  onValueChange={(v) => {
                    const n = Number(v);
                    setPickMin(n);
                    if (pickMax < n) setPickMax(n);
                  }}
                >
                  <SelectTrigger className="h-8 w-24 font-mono text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DUEL_RATINGS.map((r) => (
                      <SelectItem key={r} value={String(r)} className="font-mono text-xs">
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-800 dark:text-cyan-200">
                  Max Rating
                </span>
                <Select value={String(pickMax)} onValueChange={(v) => setPickMax(Number(v))}>
                  <SelectTrigger className="h-8 w-24 font-mono text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DUEL_RATINGS.filter((r) => r >= pickMin).map((r) => (
                      <SelectItem key={r} value={String(r)} className="font-mono text-xs">
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={picking}
                onClick={handleAutoPick}
                className="h-8 gap-1.5 text-xs font-bold"
              >
                {picking ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" />
                )}
                Auto-Pick from Codeforces
              </Button>
            </div>

            {/* Problems List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-gray-700 dark:text-zinc-200">
                  Problems &amp; Starting Base Points ({problems.length})
                </span>
                {problems.length < 12 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setProblems((prev) => [
                        ...prev,
                        {
                          input: "",
                          basePoints:
                            CONTEST_DEFAULT_BASE_POINTS[
                              Math.min(prev.length, CONTEST_DEFAULT_BASE_POINTS.length - 1)
                            ],
                        },
                      ])
                    }
                    className="h-7 gap-1 px-2 text-[11px]"
                  >
                    <Plus className="h-3 w-3" />
                    Add Problem
                  </Button>
                )}
              </div>

              <div className="space-y-2">
                {problems.map((prob, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-[36px_1fr_110px_32px] items-center gap-2"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 font-mono text-xs font-bold text-gray-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                      {contestProblemLabel(idx)}
                    </span>
                    <div className="min-w-0">
                      <Input
                        value={prob.input}
                        onChange={(e) => {
                          const val = e.target.value;
                          setProblems((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, input: val, name: undefined, rating: null } : p
                            )
                          );
                        }}
                        placeholder="e.g. 1900A or https://codeforces.com/problemset/problem/1900/A"
                        className="h-9 font-mono text-xs"
                      />
                      {prob.name && (
                        <p className="mt-0.5 truncate text-[10px] text-gray-500 dark:text-zinc-400">
                          {prob.name} {prob.rating ? `· ★ ${prob.rating}` : ""}
                        </p>
                      )}
                    </div>
                    <Input
                      type="number"
                      min={100}
                      max={10000}
                      step={50}
                      value={prob.basePoints}
                      onChange={(e) => {
                        const pts = Number(e.target.value) || 0;
                        setProblems((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, basePoints: pts } : p))
                        );
                      }}
                      className="h-9 font-mono text-xs font-bold"
                      aria-label={`Base points for problem ${contestProblemLabel(idx)}`}
                    />
                    <button
                      type="button"
                      disabled={problems.length <= 1}
                      onClick={() => setProblems((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove problem"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-3 dark:border-zinc-800">
              <Button type="button" variant="outline" size="sm" onClick={() => setCreating(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primaryBlue"
                size="sm"
                disabled={busyId === "create"}
                className="gap-1.5 font-bold"
              >
                {busyId === "create" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trophy className="h-3.5 w-3.5" />
                )}
                Create Contest Lobby
              </Button>
            </div>
          </form>
        </EditorPanel>
      )}

      {/* Contest Sections */}
      {contests.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No community contests yet"
          hint={
            canCreate
              ? "Click Create Contest to set up your first gym-style Codeforces round."
              : "Check back soon — staff will open the next Winter Camp round here."
          }
        />
      ) : (
        <div className="space-y-4">
          {[
            { label: "Live Contests", items: liveContests, tone: "emerald" as const },
            { label: "Upcoming Lobbies", items: upcomingContests, tone: "amber" as const },
            { label: "Past Contests", items: endedContests, tone: "neutral" as const },
          ]
            .filter((sec) => sec.items.length > 0)
            .map((sec) => (
              <section
                key={sec.label}
                className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90"
              >
                <div className="border-b border-gray-200/80 bg-gray-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50 sm:px-5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
                    {sec.label} ({sec.items.length})
                  </h2>
                </div>
                <div className="divide-y divide-gray-100 dark:divide-zinc-800">
                  {sec.items.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/contests/${c.id}`}
                            className="cf-nav-tab truncate text-sm font-bold text-gray-900 hover:text-sky-600 dark:text-gray-100 dark:hover:text-cyan-300"
                          >
                            {c.title}
                          </Link>
                          <StatusPill color={sec.tone}>
                            {c.status === "LIVE" ? "LIVE" : c.status === "UPCOMING" ? "LOBBY OPEN" : "ENDED"}
                          </StatusPill>
                          {c.joined && (
                            <StatusPill color="sky">Registered</StatusPill>
                          )}
                        </div>
                        {c.description && (
                          <p className="truncate text-xs text-gray-500 dark:text-zinc-400">
                            {c.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {c.durationMinutes} min
                          </span>
                          <span>{c.problemCount} problems</span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {c.participantCount} joined
                          </span>
                          {c.myScore !== null && c.status !== "UPCOMING" && (
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              Your score: {c.myScore} pts ({c.mySolved} solved)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {!c.joined && verified && (c.status === "UPCOMING" || c.status === "LIVE") && (
                          <Button
                            type="button"
                            variant="primaryBlue"
                            size="sm"
                            disabled={busyId === `join:${c.id}`}
                            onClick={() => handleJoin(c.id)}
                            className="h-8 gap-1.5 text-xs font-bold"
                          >
                            {busyId === `join:${c.id}` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            {c.status === "LIVE" ? "Join Live" : "Register"}
                          </Button>
                        )}
                        <Button asChild variant="outline" size="sm" className="h-8 gap-1 text-xs">
                          <Link href={`/contests/${c.id}`} className="cf-nav-tab">
                            Enter Room
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
        </div>
      )}
    </div>
  );
}

// src/components/duels/DuelQuickLaunch.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  ShieldAlert,
  SlidersHorizontal,
  Swords,
  X,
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
import { SearchInput } from "@/components/forms/search-input";
import {
  DUEL_BRACKETS,
  DUEL_DURATION_PRESETS,
  DUEL_MODE_CONFIG,
  DUEL_PROBLEM_COUNTS,
  DUEL_RATINGS,
  DUEL_TOPIC_TAGS,
  type DuelModeKey,
} from "@/lib/duels";
import { cn } from "@/lib/utils";
import { WhoPlays } from "./team/team-ui";

export interface QuickLaunchOpponent {
  id: string;
  username: string;
  name: string;
  cfHandle: string;
  cfRating: number | null;
  group: string | null;
}

export interface DuelLaunchPayload {
  mode: DuelModeKey;
  problemCount: number;
  durationMinutes: number;
  ratingMin: number;
  ratingMax: number;
  tags: string[];
  opponentId: string | null;
}

interface DuelQuickLaunchProps {
  verified: boolean;
  hasActiveDuel: boolean;
  opponents: QuickLaunchOpponent[];
  opponentId: string;
  onOpponentIdChange: (id: string) => void;
  busy: boolean;
  onSubmit: (payload: DuelLaunchPayload) => Promise<void>;
  onCloseMobile?: () => void;
}

export function DuelQuickLaunch({
  verified,
  hasActiveDuel,
  opponents,
  opponentId,
  onOpponentIdChange,
  busy,
  onSubmit,
  onCloseMobile,
}: DuelQuickLaunchProps) {
  const [mode, setMode] = useState<DuelModeKey>("SPRINT");
  const [problemCount, setProblemCount] = useState<number>(1);
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [ratingMin, setRatingMin] = useState<number>(800);
  const [ratingMax, setRatingMax] = useState<number>(1000);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [opponentQuery, setOpponentQuery] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const selectedOpponent = useMemo(
    () => opponents.find((o) => o.id === opponentId) ?? null,
    [opponents, opponentId]
  );

  const filteredOpponents = useMemo(() => {
    const q = opponentQuery.trim().toLowerCase();
    if (!q) return opponents.slice(0, 6);
    return opponents
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.cfHandle.toLowerCase().includes(q) ||
          (u.group && u.group.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [opponents, opponentQuery]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clampedDuration = Math.max(5, Math.min(180, Math.round(durationMinutes || 30)));
    await onSubmit({
      mode,
      problemCount,
      durationMinutes: clampedDuration,
      ratingMin,
      ratingMax: Math.max(ratingMin, ratingMax),
      tags: selectedTags,
      opponentId: opponentId === "_open" ? null : opponentId,
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/90">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-gray-200/80 bg-gray-50/90 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/60">
        <div className="flex items-center gap-2">
          <Swords className="h-4 w-4 text-sky-600 dark:text-cyan-300" aria-hidden="true" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-100">
            Quick Launch
          </h2>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close duel launcher"
            className="rounded-lg p-1 text-gray-500 dark:text-gray-400 hover:bg-gray-200/70 hover:text-gray-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-4">
        {!verified ? (
          <div className="space-y-3 rounded-xl border border-amber-300/70 bg-amber-50/80 p-3.5 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-100">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <p className="leading-relaxed">
                Verify your Codeforces handle to create or accept 1v1 duels.
              </p>
            </div>
            <Button asChild size="sm" variant="primaryBlue" className="w-full text-xs font-bold">
              <Link href="/settings" className="cf-nav-tab">
                Verify in Settings
              </Link>
            </Button>
          </div>
        ) : hasActiveDuel ? (
          <div className="space-y-2 rounded-xl border border-sky-200/80 bg-sky-50/60 p-3.5 text-xs dark:border-cyan-500/30 dark:bg-cyan-950/25">
            <p className="font-bold text-sky-900 dark:text-cyan-100">
              You already have an active match
            </p>
            <p className="text-[11px] leading-relaxed text-sky-800/80 dark:text-cyan-200/80">
              Finish the duel above before launching a new one. Giving up after it starts counts as a loss.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <WhoPlays value="Individual" />
            {/* Mode Segmented Toggle */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-gray-600 dark:text-zinc-400">
                Format
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-gray-200/90 bg-gray-50/80 p-1 dark:border-zinc-800 dark:bg-zinc-950/60">
                {(["SPRINT", "LOCKOUT"] as DuelModeKey[]).map((key) => {
                  const cfg = DUEL_MODE_CONFIG[key];
                  const active = mode === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectMode(key)}
                      className={cn(
                        "rounded-lg px-2.5 py-2 text-left transition-all cursor-pointer",
                        active
                          ? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200/90 dark:bg-zinc-800 dark:text-gray-50 dark:ring-zinc-700"
                          : "text-gray-600 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                      )}
                    >
                      <div className="text-xs font-bold">{cfg.label}</div>
                      <div className="font-mono text-[10px] text-gray-500 dark:text-zinc-400">
                        {cfg.problemCount}p · {cfg.durationMinutes}m
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rating Bracket Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-gray-600 dark:text-zinc-400">
                  Rating Range
                </span>
                <span className="font-mono text-[11px] font-bold text-sky-700 dark:text-cyan-300">
                  ★ {ratingMin}–{ratingMax}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {DUEL_BRACKETS.map((b) => {
                  const active = ratingMin === b.ratingMin && ratingMax === b.ratingMax;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setRatingMin(b.ratingMin);
                        setRatingMax(b.ratingMax);
                      }}
                      className={cn(
                        "rounded-lg border px-2.5 py-1.5 text-left font-mono text-[11px] font-semibold transition-colors cursor-pointer",
                        active
                          ? "border-sky-500 bg-sky-50/90 text-sky-800 dark:border-cyan-400 dark:bg-cyan-950/40 dark:text-cyan-200"
                          : "border-gray-200 bg-white text-gray-600 hover:border-sky-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      )}
                    >
                      {b.ratingMin}–{b.ratingMax}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Opponent Picker */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-gray-600 dark:text-zinc-400">
                  Opponent
                </span>
                {selectedOpponent ? (
                  <button
                    type="button"
                    onClick={() => onOpponentIdChange("_open")}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-600 hover:underline dark:text-cyan-300 cursor-pointer"
                  >
                    Switch to Open Lobby
                  </button>
                ) : (
                  <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                    Open Lobby
                  </span>
                )}
              </div>

              {selectedOpponent ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-400/80 bg-sky-50/70 px-3 py-2 dark:border-cyan-400/50 dark:bg-cyan-950/35">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-gray-900 dark:text-gray-100">
                      {selectedOpponent.name}
                    </p>
                    <p className="font-mono text-[10px] text-gray-500 dark:text-zinc-400">
                      @{selectedOpponent.cfHandle}
                      {selectedOpponent.cfRating !== null ? ` · ★ ${selectedOpponent.cfRating}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpponentIdChange("_open")}
                    aria-label="Clear selected opponent"
                    className="rounded-md p-1 text-gray-500 dark:text-gray-400 hover:bg-white/70 hover:text-gray-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <SearchInput
                    value={opponentQuery}
                    onChange={setOpponentQuery}
                    placeholder="Optional: search @handle or name..."
                    inputClassName="h-8 rounded-lg text-xs"
                  />
                  {opponentQuery.trim().length > 0 && (
                    <div className="max-h-40 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/50">
                      {filteredOpponents.length === 0 ? (
                        <p className="px-3 py-2 text-[11px] text-gray-500 dark:text-gray-400">
                          No verified player matched &ldquo;{opponentQuery}&rdquo;.
                        </p>
                      ) : (
                        filteredOpponents.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              onOpponentIdChange(u.id);
                              setOpponentQuery("");
                            }}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-sky-50/70 dark:hover:bg-cyan-950/30 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-gray-900 dark:text-gray-100">
                                {u.name}
                              </p>
                              <p className="truncate font-mono text-[10px] text-gray-500 dark:text-zinc-400">
                                @{u.cfHandle}
                              </p>
                            </div>
                            {u.cfRating !== null && (
                              <span className="shrink-0 font-mono text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                                ★ {u.cfRating}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Expandable Custom Settings */}
            <div className="rounded-xl border border-gray-200/80 bg-gray-50/50 dark:border-zinc-800 dark:bg-zinc-950/40">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-gray-700 hover:text-gray-900 dark:text-zinc-300 dark:hover:text-gray-100 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" />
                  Customize problems, time &amp; tags
                </span>
                {showAdvanced ? (
                  <ChevronUp className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" />
                )}
              </button>

              {showAdvanced && (
                <div className="space-y-3 border-t border-gray-200/80 p-3 dark:border-zinc-800">
                  {/* Problem Count */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-gray-600 dark:text-zinc-400">
                      Problems ({problemCount})
                    </span>
                    <div className="grid grid-cols-6 gap-1">
                      {DUEL_PROBLEM_COUNTS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setProblemCount(n)}
                          className={cn(
                            "h-7 rounded-md border font-mono text-[11px] font-bold transition-colors cursor-pointer",
                            problemCount === n
                              ? "border-sky-500 bg-sky-600 text-white dark:border-cyan-400 dark:bg-cyan-500 dark:text-slate-950"
                              : "border-gray-200 bg-white text-gray-700 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Time Limit */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-gray-600 dark:text-zinc-400">
                      Time Limit (min)
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {DUEL_DURATION_PRESETS.map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setDurationMinutes(mins)}
                          className={cn(
                            "h-7 rounded-md border px-2 font-mono text-[11px] font-bold transition-colors cursor-pointer",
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
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(Number(e.target.value) || 0)}
                        className="h-7 w-16 px-2 font-mono text-[11px] font-bold"
                        aria-label="Custom duel duration in minutes"
                      />
                    </div>
                  </div>

                  {/* Exact Min/Max Rating */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-gray-600 dark:text-zinc-400">
                        Min Rating
                      </span>
                      <Select
                        value={String(ratingMin)}
                        onValueChange={(v) => {
                          const nextMin = Number(v);
                          setRatingMin(nextMin);
                          if (ratingMax < nextMin) setRatingMax(nextMin);
                        }}
                      >
                        <SelectTrigger className="h-8 font-mono text-xs">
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
                      <span className="text-[11px] font-medium text-gray-600 dark:text-zinc-400">
                        Max Rating
                      </span>
                      <Select
                        value={String(ratingMax)}
                        onValueChange={(v) => setRatingMax(Number(v))}
                      >
                        <SelectTrigger className="h-8 font-mono text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DUEL_RATINGS.filter((r) => r >= ratingMin).map((r) => (
                            <SelectItem key={r} value={String(r)} className="font-mono text-xs">
                              {r}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Topic Tags */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-gray-600 dark:text-zinc-400">
                        Topic Tags (max 5)
                      </span>
                      {selectedTags.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedTags([])}
                          className="text-[10px] font-semibold text-rose-600 hover:underline dark:text-rose-400 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {DUEL_TOPIC_TAGS.map((tag) => {
                        const active = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(tag)}
                            className={cn(
                              "rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium transition-colors cursor-pointer",
                              active
                                ? "border-sky-500 bg-sky-600 text-white dark:border-cyan-400 dark:bg-cyan-500 dark:text-slate-950"
                                : "border-gray-200 bg-white text-gray-600 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                            )}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Submit */}
            <div className="space-y-2 pt-1">
              <p className="text-center font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                {problemCount}p · ★ {ratingMin}–{ratingMax} · {durationMinutes}m
                {selectedTags.length > 0 ? ` · ${selectedTags.length} tag${selectedTags.length > 1 ? "s" : ""}` : ""}
              </p>
              <Button
                type="submit"
                variant="primaryBlue"
                size="sm"
                disabled={busy}
                className="h-9 w-full gap-1.5 text-xs font-bold"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Swords className="h-3.5 w-3.5" />
                )}
                {selectedOpponent ? `Challenge @${selectedOpponent.cfHandle}` : "Post Open Lobby"}
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Compact XP Footer */}
      <div className="border-t border-gray-200/80 bg-gray-50/70 px-4 py-2.5 font-mono text-[10px] text-gray-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
        +15 XP win · +5 XP play · max 2/day, 1 per opponent
      </div>
    </div>
  );
}

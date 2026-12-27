// src/components/duels/DuelQuickLaunch.tsx
"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Loader2, ShieldAlert, SlidersHorizontal, Swords, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchInput } from "@/components/forms/search-input";
import { Textarea } from "@/components/ui/textarea";
import {
  CF_TAGS,
  DUEL_MINUTES,
  DUEL_RULES,
  everySolveCounts,
  FIRST_YEAR,
  MAX_PROBLEMS,
  parseProblemList,
  SPRINT_MINUTES,
  TEAM_COUNTS,
  TEAM_SIZES,
  type DuelRulesKey,
} from "@/lib/duel-rules";
import type { DuelSettings, ProblemChoice } from "@/lib/duel-settings";
import type { DuelView } from "@/lib/duel-store";
import { DUEL_BRACKETS, DUEL_DURATION_PRESETS, DUEL_PROBLEM_COUNTS, DUEL_RATINGS } from "@/lib/duels";
import { cn } from "@/lib/utils";
import { Segmented } from "./team/team-ui";

export type WhoPlays = "Individual" | "Teams";

export interface QuickLaunchOpponent {
  id: string;
  username: string;
  name: string;
  cfHandle: string;
  cfRating: number | null;
  group: string | null;
}

export type DuelLaunchPayload = DuelSettings &
  (
    | { kind: "Individual"; mode: DuelRulesKey; opponentId: string | null; pick: string | null }
    | { kind: "Teams"; rules: DuelRulesKey; teams: number; teamSize: number }
  );

const FORMATS: Record<WhoPlays, DuelRulesKey[]> = {
  Individual: ["ICPC", "LOCKOUT", "SPRINT", "FREESTYLE"],
  Teams: ["ICPC", "LOCKOUT", "SPRINT"],
};
/** "interactive" has a switch of its own. */
const TOPICS = CF_TAGS.filter((t) => t !== "interactive");

interface DuelQuickLaunchProps {
  verified: boolean;
  who: WhoPlays;
  onWhoChange: (who: WhoPlays) => void;
  /** The duel of each kind the visitor is already in, if any. */
  playing: { Individual: DuelView["status"] | null; Teams: boolean };
  opponents: QuickLaunchOpponent[];
  opponentId: string;
  onOpponentIdChange: (id: string) => void;
  busy: boolean;
  onSubmit: (payload: DuelLaunchPayload) => Promise<void>;
  onCloseMobile?: () => void;
}

export function DuelQuickLaunch({
  verified,
  who,
  onWhoChange,
  playing,
  opponents,
  opponentId,
  onOpponentIdChange,
  busy,
  onSubmit,
  onCloseMobile,
}: DuelQuickLaunchProps) {
  const [chosenMode, setMode] = useState<DuelRulesKey>("ICPC");
  const mode = FORMATS[who].includes(chosenMode) ? chosenMode : "ICPC";
  const [problemCount, setProblemCount] = useState<number>(DUEL_RULES.ICPC.problemCount);
  const [durationMinutes, setDurationMinutes] = useState<number>(DUEL_RULES.ICPC.durationMinutes);
  const [minutesPerProblem, setMinutesPerProblem] = useState<number>(10);
  const [freezeMinutes, setFreezeMinutes] = useState<number>(0);
  const [ratingMin, setRatingMin] = useState<number>(800);
  const [ratingMax, setRatingMax] = useState<number>(1000);
  const [sinceYear, setSinceYear] = useState<number | null>(null);
  const [tags, setTags] = useState<Record<string, "want" | "avoid">>({});
  const [avoidInteractive, setAvoidInteractive] = useState(true);
  const [wantsOwnList, setWantsOwnList] = useState(false);
  const [ownText, setOwnText] = useState("");
  const [pick, setPick] = useState("");
  const pickId = useId();
  const [teams, setTeams] = useState<number>(2);
  const [teamSize, setTeamSize] = useState<number>(2);
  const [opponentQuery, setOpponentQuery] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const selectedOpponent = useMemo(
    () => opponents.find((o) => o.id === opponentId) ?? null,
    [opponents, opponentId],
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
          (u.group && u.group.toLowerCase().includes(q)),
      )
      .slice(0, 8);
  }, [opponents, opponentQuery]);

  const chooseOpponent = (id: string) => {
    onOpponentIdChange(id);
    setOpponentQuery("");
  };

  const freestyle = mode === "FREESTYLE";
  const sprint = mode === "SPRINT";
  // A freestyle duel already has a problem from each player.
  const ownList = wantsOwnList && !freestyle;
  const typed = useMemo(() => parseProblemList(ownText), [ownText]);
  const count = ownList ? typed.ids.length : problemCount;
  const tooMany = ownList && count > MAX_PROBLEMS;
  const tagged = (state: "want" | "avoid") => TOPICS.filter((t) => tags[t] === state);
  const choice: ProblemChoice = {
    problemCount: Math.max(1, count),
    ratingMin,
    ratingMax: Math.max(ratingMin, ratingMax),
    sinceYear,
    tags: tagged("want"),
    avoidTags: [...tagged("avoid"), ...(avoidInteractive ? ["interactive"] : [])],
    customProblems: ownList ? typed.ids : [],
  };
  const check = useProblemCheck(
    choice,
    who === "Individual" && opponentId !== "_open" ? opponentId : null,
    showAdvanced && !tooMany && (!ownList || typed.ids.length > 0),
  );
  const matching = check === "loading" ? undefined : check?.matching;
  const unrated = who === "Teams" || ownList || freestyle;

  const handleSelectMode = (next: DuelRulesKey) => {
    setMode(next);
    setProblemCount(DUEL_RULES[next].problemCount);
    setDurationMinutes(DUEL_RULES[next].durationMinutes);
  };

  /** Once to want a topic, twice to avoid it, a third time to let it go. */
  const cycleTag = (tag: string) =>
    setTags(({ [tag]: state, ...rest }) =>
      state === "avoid" ? rest : { ...rest, [tag]: state === "want" ? "avoid" : "want" },
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const settings: DuelSettings = {
      ...choice,
      durationMinutes: Math.max(
        DUEL_MINUTES.min,
        Math.min(DUEL_MINUTES.max, Math.round(durationMinutes || DUEL_RULES[mode].durationMinutes)),
      ),
      minutesPerProblem: sprint ? minutesPerProblem : null,
      freezeMinutes: everySolveCounts(mode) ? freezeMinutes : 0,
    };
    await onSubmit(
      who === "Teams"
        ? { ...settings, kind: who, rules: mode, teams, teamSize }
        : {
            ...settings,
            kind: who,
            mode,
            opponentId: opponentId === "_open" ? null : opponentId,
            pick: freestyle ? pick : null,
          },
    );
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
              <p className="leading-relaxed">Verify your Codeforces handle to create or accept duels.</p>
            </div>
            <Button asChild size="sm" variant="primaryBlue" className="w-full text-xs font-bold">
              <Link href="/settings" className="cf-nav-tab">
                Verify in Settings
              </Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <Segmented
              label="Who plays"
              options={["Individual", "Teams"] as const}
              value={who}
              onChange={onWhoChange}
            />
            {playing[who] ? (
              <div className="space-y-2 rounded-xl border border-sky-200/80 bg-sky-50/60 p-3.5 text-xs dark:border-cyan-500/30 dark:bg-cyan-950/25">
                <p className="font-bold text-sky-900 dark:text-cyan-100">
                  {who === "Teams"
                    ? "You are already in a team duel"
                    : playing.Individual === "WAITING"
                      ? "You already have a duel waiting"
                      : "You already have an active match"}
                </p>
                <p className="text-[11px] leading-relaxed text-sky-800/80 dark:text-cyan-200/80">
                  {who === "Teams"
                    ? "Finish or leave the one above before opening another lobby."
                    : playing.Individual === "WAITING"
                      ? "Cancel it above to launch a different one."
                      : "Finish the duel above before launching a new one. Giving up after it starts counts as a loss."}
                </p>
              </div>
            ) : (
              <>
                {who === "Teams" && (
                  <>
                    <Segmented label="Teams" options={TEAM_COUNTS} value={teams} onChange={setTeams} />
                    <Segmented
                      label="Players per team"
                      options={TEAM_SIZES}
                      value={teamSize}
                      onChange={setTeamSize}
                    />
                  </>
                )}
                {/* Mode Segmented Toggle */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-gray-600 dark:text-zinc-400">Format</span>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-gray-200/90 bg-gray-50/80 p-1 dark:border-zinc-800 dark:bg-zinc-950/60">
                    {FORMATS[who].map((key) => {
                      const cfg = DUEL_RULES[key];
                      const active = mode === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleSelectMode(key)}
                          className={cn(
                            "rounded-lg px-2.5 py-2 text-left transition-all cursor-pointer",
                            active
                              ? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200/90 dark:bg-zinc-800 dark:text-gray-50 dark:ring-zinc-700"
                              : "text-gray-600 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-200",
                          )}
                        >
                          <div className="text-xs font-bold">{cfg.label}</div>
                          <div className="font-mono text-[10px] text-gray-500 dark:text-zinc-400">
                            {key === "FREESTYLE" ? "1+2" : cfg.problemCount}p · {cfg.durationMinutes}m
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] leading-relaxed text-gray-600 dark:text-zinc-400">
                    {DUEL_RULES[mode].summary}
                  </p>
                </div>

                {sprint && (
                  <PickOne
                    label="Time per problem"
                    value={minutesPerProblem}
                    options={[...SPRINT_MINUTES]}
                    render={(m) => `${m} minutes`}
                    onChange={setMinutesPerProblem}
                  />
                )}
                {freestyle && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor={pickId}
                      className="text-[11px] font-semibold text-gray-600 dark:text-zinc-400"
                    >
                      The problem you set for your rival
                    </label>
                    <Input
                      id={pickId}
                      required
                      value={pick}
                      onChange={(e) => setPick(e.target.value)}
                      placeholder={`1900A or a link, rated ${ratingMin}–${ratingMax}`}
                      className="h-8 rounded-lg font-mono text-xs"
                    />
                  </div>
                )}

                {/* Rating Bracket Presets */}
                {!ownList && (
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
                            aria-pressed={active}
                            onClick={() => {
                              setRatingMin(b.ratingMin);
                              setRatingMax(b.ratingMax);
                            }}
                            className={cn(
                              "rounded-lg border px-2.5 py-1.5 text-left font-mono text-[11px] font-semibold transition-colors cursor-pointer",
                              active
                                ? "border-sky-500 bg-sky-50/90 text-sky-800 dark:border-cyan-400 dark:bg-cyan-950/40 dark:text-cyan-200"
                                : "border-gray-200 bg-white text-gray-600 hover:border-sky-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300",
                            )}
                          >
                            {b.ratingMin}–{b.ratingMax}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Opponent Picker */}
                {who === "Individual" && (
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
                        <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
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
                          onKeyDown={(e) => {
                            const first = opponentQuery.trim() ? filteredOpponents[0] : undefined;
                            if (e.key === "Enter" && first) chooseOpponent(first.id);
                          }}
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
                                  onClick={() => chooseOpponent(u.id)}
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
                )}

                {/* Expandable Custom Settings */}
                <div className="rounded-xl border border-gray-200/80 bg-gray-50/50 dark:border-zinc-800 dark:bg-zinc-950/40">
                  <button
                    type="button"
                    aria-expanded={showAdvanced}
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
                      {!freestyle && (
                        <Segmented
                          label="Problems"
                          options={["Random", "My own list"] as const}
                          value={ownList ? "My own list" : "Random"}
                          onChange={(next) => setWantsOwnList(next === "My own list")}
                        />
                      )}
                      {ownList && (
                        <div className="space-y-1.5">
                          <Textarea
                            value={ownText}
                            onChange={(e) => setOwnText(e.target.value)}
                            rows={4}
                            aria-label="Your problems, one per line"
                            placeholder={`1900A\n1901/B\nor Codeforces links, up to ${MAX_PROBLEMS}`}
                            className="rounded-lg px-2.5 py-2 font-mono text-xs"
                          />
                          {tooMany && (
                            <p role="alert" className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                              A duel takes up to {MAX_PROBLEMS} problems. Take out {count - MAX_PROBLEMS}.
                            </p>
                          )}
                          <OwnListCheck bad={typed.bad} check={check} />
                        </div>
                      )}

                      {/* Problem Count */}
                      {!ownList && (
                        <div className="space-y-1">
                          <span className="text-[11px] font-medium text-gray-600 dark:text-zinc-400">
                            {freestyle ? "Random problems" : "Problems"} ({problemCount})
                          </span>
                          <div className="grid grid-cols-5 gap-1">
                            {DUEL_PROBLEM_COUNTS.map((n) => (
                              <button
                                key={n}
                                type="button"
                                aria-pressed={problemCount === n}
                                onClick={() => setProblemCount(n)}
                                className={cn(
                                  "h-7 rounded-md border font-mono text-[11px] font-bold transition-colors cursor-pointer",
                                  problemCount === n
                                    ? "border-sky-500 bg-sky-600 text-white dark:border-cyan-400 dark:bg-cyan-500 dark:text-slate-950"
                                    : "border-gray-200 bg-white text-gray-700 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200",
                                )}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Time Limit */}
                      {!sprint && (
                        <div className="space-y-1">
                          <span className="text-[11px] font-medium text-gray-600 dark:text-zinc-400">
                            Time Limit (min)
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            {DUEL_DURATION_PRESETS.map((mins) => (
                              <button
                                key={mins}
                                type="button"
                                aria-pressed={durationMinutes === mins}
                                onClick={() => setDurationMinutes(mins)}
                                className={cn(
                                  "h-7 rounded-md border px-2 font-mono text-[11px] font-bold transition-colors cursor-pointer",
                                  durationMinutes === mins
                                    ? "border-sky-500 bg-sky-600 text-white dark:border-cyan-400 dark:bg-cyan-500 dark:text-slate-950"
                                    : "border-gray-200 bg-white text-gray-700 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200",
                                )}
                              >
                                {mins}m
                              </button>
                            ))}
                            <Input
                              type="number"
                              min={5}
                              max={DUEL_MINUTES.max}
                              value={durationMinutes}
                              onChange={(e) => setDurationMinutes(Number(e.target.value) || 0)}
                              className="h-7 w-16 px-2 font-mono text-[11px] font-bold"
                              aria-label="Custom duel duration in minutes"
                            />
                          </div>
                        </div>
                      )}

                      {everySolveCounts(mode) && (
                        <label className="flex items-center justify-between gap-3 text-[11px] font-medium text-gray-600 dark:text-zinc-400">
                          Freeze last N minutes (0 = off)
                          <Input
                            type="number"
                            min={0}
                            max={Math.max(0, durationMinutes - 1)}
                            value={freezeMinutes}
                            onChange={(e) =>
                              setFreezeMinutes(Math.max(0, Math.round(Number(e.target.value) || 0)))
                            }
                            className="h-7 w-16 px-2 font-mono text-[11px] font-bold"
                          />
                        </label>
                      )}

                      {!ownList && (
                        <>
                          <PickOne
                            label="From year"
                            value={sinceYear ?? 0}
                            options={[0, ...YEARS]}
                            render={(y) => (y === 0 ? "Any" : String(y))}
                            onChange={(y) => setSinceYear(y || null)}
                          />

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
                                <SelectTrigger aria-label="Min rating" className="h-8 font-mono text-xs">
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
                                <SelectTrigger aria-label="Max rating" className="h-8 font-mono text-xs">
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
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-medium text-gray-600 dark:text-zinc-400">
                                Tags: tap once to want, twice to avoid
                              </span>
                              {Object.keys(tags).length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setTags({})}
                                  className="text-[10px] font-semibold text-rose-700 hover:underline dark:text-rose-400 cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {TOPICS.map((tag) => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => cycleTag(tag)}
                                  aria-label={
                                    tags[tag] ? `${tag}: ${tags[tag] === "want" ? "wanted" : "avoided"}` : tag
                                  }
                                  className={cn(
                                    "rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium transition-colors cursor-pointer",
                                    tags[tag] === "want"
                                      ? "border-sky-500 bg-sky-600 text-white dark:border-cyan-400 dark:bg-cyan-500 dark:text-slate-950"
                                      : tags[tag] === "avoid"
                                        ? "border-red-500 bg-red-600 text-white line-through dark:border-red-400 dark:bg-red-500 dark:text-white"
                                        : "border-gray-200 bg-white text-gray-600 hover:border-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
                                  )}
                                >
                                  {tag}
                                </button>
                              ))}
                            </div>
                            <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11px] font-medium text-gray-700 dark:text-zinc-300">
                              <input
                                type="checkbox"
                                checked={avoidInteractive}
                                onChange={(e) => setAvoidInteractive(e.target.checked)}
                                className="h-4 w-4 accent-sky-600 dark:accent-cyan-400"
                              />
                              Avoid interactive problems
                            </label>
                          </div>
                          <p
                            className={cn(
                              "text-[11px] font-semibold",
                              matching !== undefined && matching < problemCount
                                ? "text-rose-700 dark:text-rose-400"
                                : "text-gray-600 dark:text-zinc-300",
                            )}
                            aria-live="polite"
                          >
                            {check === "loading"
                              ? "Counting problems…"
                              : matching !== undefined
                                ? `${matching.toLocaleString("en")} unsolved ${matching === 1 ? "problem matches" : "problems match"}.`
                                : ""}
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Submit */}
                <div className="space-y-2 pt-1">
                  <p className="text-center font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                    {who === "Teams" ? `${teams}×${teamSize} players · ` : ""}
                    {freestyle ? `${problemCount}+2` : count}p ·{" "}
                    {ownList ? "own list" : `★ ${ratingMin}–${ratingMax}`} ·{" "}
                    {sprint ? `${minutesPerProblem}m each` : `${durationMinutes}m`}
                  </p>
                  <Button
                    type="submit"
                    variant="primaryBlue"
                    size="sm"
                    disabled={busy || (ownList && !typed.ids.length) || tooMany}
                    className="h-9 w-full gap-1.5 text-xs font-bold"
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Swords className="h-3.5 w-3.5" />
                    )}
                    {who === "Teams"
                      ? "Open the Lobby"
                      : selectedOpponent
                        ? `Challenge @${selectedOpponent.cfHandle}`
                        : "Post Open Lobby"}
                  </Button>
                </div>
              </>
            )}
          </form>
        )}
      </div>

      {/* Compact XP Footer */}
      <div className="border-t border-gray-200/80 bg-gray-50/70 px-4 py-2.5 font-mono text-[10px] text-gray-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
        {unrated ? "Unrated · no XP" : "+15 XP win · +5 XP play · max 2/day, 1 per opponent"}
      </div>
    </div>
  );
}

const YEARS = Array.from(
  { length: new Date().getUTCFullYear() - FIRST_YEAR + 1 },
  (_, i) => new Date().getUTCFullYear() - i,
);

function PickOne({
  label,
  value,
  options,
  render,
  onChange,
}: {
  label: string;
  value: number;
  options: number[];
  render: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[11px] font-semibold text-gray-600 dark:text-zinc-400">{label}</span>
      <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger aria-label={label} className="h-8 w-32 font-mono text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={String(o)} className="font-mono text-xs">
              {render(o)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface CheckedProblem {
  id: string;
  name: string | null;
  rating: number | null;
  solved: boolean;
}
type ProblemCheck = { matching?: number; problems?: CheckedProblem[] } | "loading" | null;

const CHECK_DELAY_MS = 500;

/** Asks how many problems fit, or whether the own list works. Null when there is no answer. */
function useProblemCheck(choice: ProblemChoice, opponentId: string | null, enabled: boolean): ProblemCheck {
  const [check, setCheck] = useState<ProblemCheck>(null);
  // The count does not depend on how many problems are asked for.
  const query = JSON.stringify({ ...choice, problemCount: 1, opponentId });
  useEffect(() => {
    if (!enabled) return setCheck(null);
    const stop = new AbortController();
    setCheck("loading");
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/duels/problems", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: query,
          signal: stop.signal,
        });
        setCheck(res.ok ? await res.json() : null);
      } catch {
        if (!stop.signal.aborted) setCheck(null);
      }
    }, CHECK_DELAY_MS);
    return () => {
      stop.abort();
      window.clearTimeout(timer);
    };
  }, [query, enabled]);
  return check;
}

function OwnListCheck({ bad, check }: { bad: string[]; check: ProblemCheck }) {
  const problems = (check !== "loading" && check?.problems) || [];
  return (
    <ul className="space-y-0.5 text-[11px]" aria-live="polite">
      {bad.map((text) => (
        <li key={`bad:${text}`} className="truncate font-semibold text-rose-700 dark:text-rose-400">
          {text}: not a problem id
        </li>
      ))}
      {check === "loading" && <li className="text-gray-600 dark:text-zinc-400">Checking…</li>}
      {problems.map((p) => (
        <li
          key={p.id}
          className={cn(
            "truncate",
            p.name && !p.solved
              ? "text-gray-600 dark:text-zinc-300"
              : "font-semibold text-rose-700 dark:text-rose-400",
          )}
        >
          <span className="font-mono font-bold">{p.id}</span>{" "}
          {!p.name
            ? "is not on Codeforces"
            : p.solved
              ? "is already solved"
              : `${p.name}${p.rating ? ` · ${p.rating}` : ""}`}
        </li>
      ))}
    </ul>
  );
}

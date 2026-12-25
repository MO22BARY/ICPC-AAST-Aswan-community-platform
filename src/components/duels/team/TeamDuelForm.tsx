// src/components/duels/team/TeamDuelForm.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiErrorMessage } from "@/lib/api-error";
import { DUEL_RATINGS, DUEL_TOPIC_TAGS } from "@/lib/duels";
import type { TeamDuelSettings } from "@/lib/team-duel-store";
import { TEAM_COUNTS, TEAM_DURATIONS, TEAM_PROBLEM_COUNTS, TEAM_RULES, TEAM_SIZES } from "@/lib/team-duels";
import { cn } from "@/lib/utils";
import { Panel, Segmented, TeamDuelHeading, WhoPlays } from "./team-ui";

const MAX_TOPICS = 5;

export function TeamDuelForm() {
  const router = useRouter();
  const [form, setForm] = useState<TeamDuelSettings>({
    rules: "ICPC",
    teams: 2,
    teamSize: 2,
    problemCount: 5,
    durationMinutes: 90,
    ratingMin: 800,
    ratingMax: 1200,
    tags: [],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<TeamDuelSettings>) => setForm((f) => ({ ...f, ...change }));

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/team-duels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(apiErrorMessage(body, "The lobby could not be opened."));
      router.push(`/duels/team/${body.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The lobby could not be opened.");
      setBusy(false);
    }
  };

  const ratingSelect = (label: string, value: number, options: number[], onPick: (rating: number) => void) => (
    <div>
      <p className="mb-1.5 text-xs font-medium text-gray-600 dark:text-zinc-400">{label}</p>
      <Select value={String(value)} onValueChange={(v) => onPick(Number(v))}>
        <SelectTrigger aria-label={label} className="h-11 font-mono text-sm font-bold">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((r) => (
            <SelectItem key={r} value={String(r)} className="font-mono">
              {r}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <form
      className="mx-auto max-w-5xl space-y-4 font-sans"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {error && (
        <Toast variant="error" onDismiss={() => setError(null)}>
          {error}
        </Toast>
      )}
      <TeamDuelHeading title="New team duel">
        Set the rules, then share the link. Problems stay hidden until everyone is ready.
      </TeamDuelHeading>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Teams">
          <WhoPlays value="Teams" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Segmented label="Teams" options={TEAM_COUNTS} value={form.teams} onChange={(teams) => set({ teams })} />
            <Segmented
              label="Players per team"
              options={TEAM_SIZES}
              value={form.teamSize}
              onChange={(teamSize) => set({ teamSize })}
            />
          </div>
          <p className="mt-4 text-sm leading-relaxed text-gray-600 dark:text-zinc-300">
            {form.teams * form.teamSize} players. A problem counts for a team when any member solves it. Everyone picks a
            side in the lobby. Unrated, no XP.
          </p>
        </Panel>

        <Panel title="Rules">
          <Segmented
            label="Winner"
            options={["ICPC", "LOCKOUT"] as const}
            value={form.rules}
            onChange={(rules) => set({ rules })}
            render={(r) => TEAM_RULES[r].label}
          />
          <p className="mt-4 text-sm leading-relaxed text-gray-600 dark:text-zinc-300">{TEAM_RULES[form.rules].summary}</p>
        </Panel>
      </div>

      <Panel title="Problems">
        <div className="grid gap-4 md:grid-cols-2">
          <Segmented
            label="Problems"
            options={TEAM_PROBLEM_COUNTS}
            value={form.problemCount}
            onChange={(problemCount) => set({ problemCount })}
          />
          <Segmented
            label="Minutes"
            options={TEAM_DURATIONS}
            value={form.durationMinutes}
            onChange={(durationMinutes) => set({ durationMinutes })}
          />
          {ratingSelect("Rating from", form.ratingMin, DUEL_RATINGS, (ratingMin) =>
            set({ ratingMin, ratingMax: Math.max(ratingMin, form.ratingMax) })
          )}
          {ratingSelect(
            "Rating to",
            form.ratingMax,
            DUEL_RATINGS.filter((r) => r >= form.ratingMin),
            (ratingMax) => set({ ratingMax })
          )}
        </div>
        <fieldset className="mt-4">
          <legend className="mb-1.5 text-xs font-medium text-gray-600 dark:text-zinc-400">
            Topics, up to {MAX_TOPICS}. None means any.
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {DUEL_TOPIC_TAGS.map((tag) => {
              const on = form.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && form.tags.length >= MAX_TOPICS}
                  onClick={() => set({ tags: on ? form.tags.filter((t) => t !== tag) : [...form.tags, tag] })}
                  className={cn(
                    "h-8 rounded-full px-3 text-xs font-semibold transition-colors disabled:opacity-40",
                    on
                      ? "bg-sky-600 text-white dark:bg-cyan-400 dark:text-slate-950"
                      : "bg-gray-500/10 text-gray-700 hover:bg-gray-500/20 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:bg-white/15"
                  )}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </fieldset>
      </Panel>

      <div className="flex justify-end">
        <Button type="submit" variant="primaryBlue" disabled={busy} className="h-11 w-full px-8 font-bold sm:w-auto">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Open the lobby
        </Button>
      </div>
    </form>
  );
}

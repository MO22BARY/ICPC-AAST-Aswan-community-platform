// src/components/duels/duel-card.tsx
// The frame and the pieces a duel is shown with, the same for two players and for teams.
"use client";

import type { ReactNode } from "react";
import type { DuelRulesKey } from "@/lib/duel-rules";
import type { DuelCell } from "@/lib/duel-store";
import { cn } from "@/lib/utils";

const DOT = {
  live: { label: "Live", dot: "bg-emerald-500", ping: "bg-emerald-400" },
  waiting: { label: "Waiting", dot: "bg-amber-500", ping: "bg-amber-400" },
  done: { label: "Completed", dot: "bg-gray-400 dark:bg-zinc-500", ping: null },
  closed: { label: "Closed", dot: "bg-gray-400 dark:bg-zinc-500", ping: null },
} as const;

export function DuelCard({
  state,
  chips,
  aside,
  footer,
  children,
}: {
  state: keyof typeof DOT;
  chips: string[];
  aside?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { label, dot, ping } = DOT[state];
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 bg-gray-50/90 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-gray-100">
            <span className="relative flex h-2.5 w-2.5">
              {ping && <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-75", ping)} />}
              <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", dot)} />
            </span>
            {label}
          </span>
          {chips.map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-gray-200/90 bg-white px-2.5 py-0.5 text-[11px] font-medium text-gray-600 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-300"
            >
              {chip}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">{aside}</div>
      </div>
      <div className="px-4 py-5 sm:px-6 sm:py-6">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200/80 bg-gray-50/70 px-4 py-2.5 text-xs text-gray-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400 sm:px-5">
          {footer}
        </div>
      )}
    </section>
  );
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** What the clock of a running duel counts, and the line under it. */
export function runningClock(
  d: {
    endsAt: string | Date | null;
    closesAt: string | Date | null;
    minutesPerProblem: number | null;
    opened: number;
    problemCount: number;
    frozen: boolean;
    settling: boolean;
  },
  nowMs: number,
  playing: boolean
): { left: number; note: string | null } {
  const leftUntil = (at: string | Date | null) => (at ? new Date(at).getTime() - nowMs : 0);
  if (d.settling) return { left: leftUntil(d.closesAt ?? d.endsAt), note: "Decided. Checking the last verdicts." };
  if (d.minutesPerProblem) {
    return d.closesAt
      ? { left: leftUntil(d.closesAt), note: `Problem ${d.opened} of ${d.problemCount}` }
      : { left: 0, note: "Waiting for the last verdicts." };
  }
  const left = leftUntil(d.endsAt);
  if (left <= 0) return { left, note: "Time is up. Waiting for the last verdicts." };
  if (d.frozen) return { left, note: playing ? "Frozen: you only see your own verdicts." : "Frozen until the end." };
  return { left, note: null };
}

/** "3p · ★ 800–1000 · 45m", or what replaces the parts the host chose otherwise. */
export function duelFacts(d: {
  mode?: DuelRulesKey;
  problemCount: number;
  ratingMin: number;
  ratingMax: number;
  durationMinutes: number;
  minutesPerProblem?: number | null;
  freezeMinutes?: number;
  sinceYear?: number | null;
  tags?: string[];
  ownList: boolean;
}): string {
  return [
    // Freestyle adds the one each player sets.
    d.mode === "FREESTYLE" ? `${d.problemCount}+2p` : `${d.problemCount}p`,
    d.ownList ? "host's own list" : `★ ${d.ratingMin}–${d.ratingMax}`,
    d.minutesPerProblem ? `${d.minutesPerProblem}m each` : `${d.durationMinutes}m`,
    d.freezeMinutes ? `freeze ${d.freezeMinutes}m` : "",
    d.sinceYear && !d.ownList ? `from ${d.sinceYear}` : "",
    d.ownList ? "" : (d.tags ?? []).map((t) => `#${t}`).join(" "),
  ]
    .filter(Boolean)
    .join(" · ");
}

export const problemLetter = (order: number) => String.fromCharCode(65 + Math.max(0, Math.min(25, order)));

/** One side's result on one problem; `null` when the problem is not theirs. */
export function VerdictCell({ cell, title }: { cell: DuelCell | null; title?: string }) {
  const box = "flex h-12 flex-col items-center justify-center rounded-xl border px-2 font-mono leading-tight";
  if (!cell) {
    return (
      <span className={cn(box, "border-transparent text-xs text-gray-400 dark:text-zinc-600")} title="Not their problem">
        –
      </span>
    );
  }
  if (cell.minute !== null) {
    return (
      <span
        title={title ?? (cell.counts ? undefined : "Solved after the other side")}
        className={cn(
          box,
          cell.counts
            ? "border-emerald-200/80 bg-emerald-50/90 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-950/45 dark:text-emerald-300"
            : "border-gray-200/90 bg-gray-500/[0.07] text-gray-500 dark:border-zinc-700/80 dark:bg-white/[0.04] dark:text-zinc-400"
        )}
      >
        <span className="text-xs font-bold">{cell.counts ? `+${cell.wrong || ""}` : "late"}</span>
        <span className="mt-0.5 text-[11px] font-medium">{cell.minute}&prime;</span>
      </span>
    );
  }
  if (cell.hidden > 0) {
    return (
      <span
        title="Sent after the freeze"
        className={cn(
          box,
          "border-sky-200/80 bg-sky-50/90 text-sky-700 dark:border-cyan-500/35 dark:bg-cyan-950/45 dark:text-cyan-300"
        )}
      >
        <span className="text-xs font-bold">?{cell.wrong + cell.hidden}</span>
      </span>
    );
  }
  if (cell.wrong > 0) {
    return (
      <span
        className={cn(
          box,
          "border-rose-200/80 bg-rose-50/90 text-xs font-bold text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-400"
        )}
      >
        -{cell.wrong}
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label="Nothing sent yet"
      className={cn(box, "border-dashed border-gray-200/90 dark:border-zinc-700/80")}
    />
  );
}

// src/components/duels/team/team-ui.tsx
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** One colour per side, the same in the lobby, the scoreboard and the result. */
export const TEAM_LOOK = [
  { dot: "bg-sky-500", text: "text-sky-700 dark:text-sky-300" },
  { dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-300" },
  { dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-300" },
  { dot: "bg-violet-500", text: "text-violet-700 dark:text-violet-300" },
  { dot: "bg-rose-500", text: "text-rose-700 dark:text-rose-300" },
  { dot: "bg-teal-500", text: "text-teal-700 dark:text-teal-300" },
] as const;

export function Panel({ title, aside, children }: { title: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-gray-200/80 px-4 py-2.5 dark:border-zinc-800 sm:px-5">
        <h2 className="text-sm font-bold text-gray-900 dark:text-gray-50">{title}</h2>
        {aside}
      </div>
      <div className="flex-1 p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function TeamDuelHeading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="scenery-heading">
      <Link
        href="/duels"
        className="cf-nav-tab inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-gray-900 dark:text-zinc-300 dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Duels
      </Link>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-50">{title}</h1>
      <p className="mt-1 text-sm text-gray-600 dark:text-zinc-300">{children}</p>
    </header>
  );
}

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  render = String,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  render?: (value: T) => string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-xs font-medium text-gray-600 dark:text-zinc-400">{label}</legend>
      <div className="flex gap-1 rounded-2xl bg-gray-500/10 p-1 dark:bg-white/[0.06]">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => onChange(option)}
            className={cn(
              "h-9 min-w-0 flex-1 rounded-xl px-1.5 text-sm font-bold tabular-nums transition-colors",
              option === value
                ? "bg-sky-600 text-white dark:bg-cyan-400 dark:text-slate-950"
                : "text-gray-600 hover:text-gray-900 dark:text-zinc-300 dark:hover:text-white"
            )}
          >
            {render(option)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** The same choice on both forms: a 1v1 duel lives in the arena, a team duel has its own page. */
export function WhoPlays({ value }: { value: "Individual" | "Teams" }) {
  const router = useRouter();
  return (
    <Segmented
      label="Who plays"
      options={["Individual", "Teams"] as const}
      value={value}
      onChange={(next) => next !== value && router.push(next === "Teams" ? "/duels/team/new" : "/duels")}
    />
  );
}

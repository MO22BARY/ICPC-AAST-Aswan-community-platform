// src/components/duels/team/team-ui.tsx
"use client";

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
      <legend className="mb-1.5 text-[11px] font-semibold text-gray-600 dark:text-zinc-400">{label}</legend>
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
                : "text-gray-600 hover:text-gray-900 dark:text-zinc-300 dark:hover:text-white",
            )}
          >
            {render(option)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

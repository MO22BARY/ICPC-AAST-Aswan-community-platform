// src/components/data-display/sheet-progress.tsx
"use client";

import { CheckCircle2, Trophy } from "lucide-react";
import { StatusPill } from "@/components/data-display/status-pill";
import { AUTHORABLE_LEVELS, levelBadgeLabel } from "@/lib/squad-level";
import { cn } from "@/lib/utils";

interface SheetProgressProps {
  title: string;
  level?: number | null;
  solved: number;
  total: number;
  xpEarned: number;
}

function sheetLevelLabel(level: number): string {
  const authorable = AUTHORABLE_LEVELS.find((authorableLevel) => authorableLevel === level);
  return authorable !== undefined ? levelBadgeLabel(authorable) : `Level ${level}`;
}

/**
 * Circular completion ring — the fraction alone hides how close a 40-problem
 * sheet is, and a straight bar hides it too when the number is the point.
 */
function CompletionRing({ percent, complete }: { percent: number; complete: boolean }) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - percent / 100);

  return (
    <div className="relative h-12 w-12 shrink-0" aria-hidden="true">
      <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90">
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          strokeWidth="4"
          className="stroke-gray-200 dark:stroke-zinc-800"
        />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={cn(
            "transition-[stroke-dashoffset] duration-500 ease-out",
            complete ? "stroke-amber-500" : "stroke-teal-500"
          )}
        />
      </svg>
      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold",
          complete ? "text-amber-600 dark:text-amber-400" : "text-teal-600 dark:text-teal-400"
        )}
      >
        {percent}%
      </span>
    </div>
  );
}

export function SheetProgress({ title, level, solved, total, xpEarned }: SheetProgressProps) {
  const percent = total > 0 ? Math.round((solved / total) * 100) : 0;
  const complete = total > 0 && solved >= total;
  const remaining = Math.max(0, total - solved);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-bold text-gray-900 dark:text-gray-100">{title}</h3>
            {typeof level === "number" && (
              <StatusPill color="sky">{sheetLevelLabel(level)}</StatusPill>
            )}
            {complete && (
              <StatusPill color="amber" icon={<Trophy className="h-3 w-3" />}>
                Sheet complete
              </StatusPill>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {total === 0 ? (
              "No problems assigned yet."
            ) : complete ? (
              <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> All {total} solved — completion bonus paid.
              </span>
            ) : (
              <>
                {remaining} left to solve · finish all {total} for the +50 XP bonus
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="flex items-baseline justify-end gap-1 font-mono leading-none">
              <span
                className={cn(
                  "text-2xl font-extrabold",
                  complete
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-teal-600 dark:text-teal-400"
                )}
              >
                {solved}
              </span>
              <span className="text-sm font-semibold text-muted-foreground">/ {total}</span>
            </div>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">solved</span>
          </div>
          <CompletionRing percent={percent} complete={complete} />
          <StatusPill color="amber" tone="tinted">
            +{xpEarned} XP
          </StatusPill>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label={`${solved} of ${total} problems solved in ${title}`}
        aria-valuenow={solved}
        aria-valuemin={0}
        aria-valuemax={total}
        className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-800"
      >
        <div
          className={cn(
            "h-full rounded-full bg-gradient-to-r transition-[width] duration-500 ease-out",
            complete ? "from-amber-400 to-amber-600" : "from-sky-500 to-teal-500"
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

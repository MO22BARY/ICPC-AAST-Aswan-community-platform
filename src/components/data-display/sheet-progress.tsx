// src/components/data-display/sheet-progress.tsx
"use client";

import { CheckCircle2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/data-display/status-pill";
import { AUTHORABLE_LEVELS, levelBadgeLabel } from "@/lib/squad-level";

interface SheetProgressProps {
  title: string;
  level?: number | null;
  solved: number;
  total: number;
  xpEarned: number;
  /** Direct Codeforces link for the whole sheet — renders the primary "Open Sheet" action. */
  sheetUrl?: string | null;
}

function sheetLevelLabel(level: number): string {
  const authorable = AUTHORABLE_LEVELS.find((authorableLevel) => authorableLevel === level);
  return authorable !== undefined ? levelBadgeLabel(authorable) : `Level ${level}`;
}

export function SheetProgress({ title, level, solved, total, xpEarned, sheetUrl }: SheetProgressProps) {
  const complete = total > 0 && solved >= total;
  const percent = total > 0 ? Math.round((solved / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-base font-bold text-gray-900 dark:text-gray-100">{title}</h2>
          {typeof level === "number" && <StatusPill color="sky">{sheetLevelLabel(level)}</StatusPill>}
          {total > 0 && (
            <StatusPill color={complete ? "emerald" : "neutral"} className="font-mono">
              {percent}%
            </StatusPill>
          )}
          {complete && (
            <StatusPill color="emerald" icon={<CheckCircle2 className="h-3 w-3" />}>
              Complete
            </StatusPill>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {total === 0 ? (
            <span>No problems listed yet — they appear here once the coach imports the sheet.</span>
          ) : (
            <>
              <span className="font-mono font-semibold text-gray-700 dark:text-zinc-200">
                {solved} / {total} solved
              </span>
              {xpEarned > 0 && (
                <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                  +{xpEarned.toLocaleString("en")} XP earned
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {sheetUrl && (
        <Button asChild variant="primaryBlue" size="sm" className="shrink-0 gap-1.5">
          <a
            href={sheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="cf-nav-tab"
            title="Open this sheet on Codeforces"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open on Codeforces
          </a>
        </Button>
      )}
    </div>
  );
}

/** Thin flush-to-edge progress bar for the bottom of the sheet card. */
export function SheetProgressBar({
  solved,
  total,
  title,
}: {
  solved: number;
  total: number;
  title: string;
}) {
  const percent = total > 0 ? Math.round((solved / total) * 100) : 0;

  return (
    <div
      role="progressbar"
      aria-label={`${solved} of ${total} problems solved in ${title}`}
      aria-valuenow={solved}
      aria-valuemin={0}
      aria-valuemax={total}
      className="winter-progress-track h-2 w-full overflow-hidden bg-gray-200 dark:bg-zinc-800"
    >
      <div
        className={`winter-progress-fill h-full bg-emerald-500 transition-[width] duration-500 ease-out${
          percent >= 100 ? " winter-progress-complete" : ""
        }`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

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

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-base font-bold text-gray-900 dark:text-gray-100">{title}</h3>
          {typeof level === "number" && <StatusPill color="sky">{sheetLevelLabel(level)}</StatusPill>}
          {complete && (
            <StatusPill color="emerald" icon={<CheckCircle2 className="h-3 w-3" />}>
              Complete
            </StatusPill>
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {total === 0 ? (
            "No problems listed yet — they appear here once the coach imports the sheet."
          ) : (
            <>
              {solved} / {total} solved 
            </>
          )}
        </p>
      </div>

      {sheetUrl && (
        <Button asChild size="sm" className="shrink-0 gap-1.5">
          <a href={sheetUrl} target="_blank" rel="noopener noreferrer" title="Open this sheet on Codeforces">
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
      className="winter-progress-track h-1.5 w-full overflow-hidden bg-gray-200 dark:bg-zinc-800"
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

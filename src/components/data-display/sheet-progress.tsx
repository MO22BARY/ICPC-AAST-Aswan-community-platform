// src/components/data-display/sheet-progress.tsx
"use client";

import { Check, ExternalLink, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/data-display/status-pill";
import { AUTHORABLE_LEVELS, levelBadgeLabel } from "@/lib/squad-level";
import { cn } from "@/lib/utils";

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

/** One sheet: its picture, its name, how much of it is solved and the way to Codeforces. */
export function SheetProgress({ title, level, solved, total, xpEarned, sheetUrl }: SheetProgressProps) {
  const complete = total > 0 && solved >= total;

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
        <span
          aria-hidden="true"
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset",
            complete
              ? "bg-emerald-500 text-white ring-emerald-600/30"
              : total === 0
                ? "bg-gray-100 text-gray-400 ring-gray-200 dark:bg-zinc-800 dark:text-zinc-500 dark:ring-zinc-700"
                : "bg-sky-50 text-sky-600 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800/60"
          )}
        >
          {complete ? <Check className="h-5 w-5" strokeWidth={3} /> : <FileSpreadsheet className="h-5 w-5" />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="min-w-0 break-words text-base font-bold leading-snug text-gray-900 dark:text-gray-100">
              <bdi>{title}</bdi>
            </h2>
            {typeof level === "number" && <StatusPill color="sky">{sheetLevelLabel(level)}</StatusPill>}
            {complete && <StatusPill color="emerald">Complete</StatusPill>}
          </div>

          {total === 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">No problems yet. The coach will add them.</p>
          ) : (
            <>
              <SheetProgressBar solved={solved} total={total} title={title} />
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
                <span>
                  <b className="text-sm text-gray-900 dark:text-gray-100">{solved}</b> / {total} solved
                </span>
                {xpEarned > 0 && (
                  <span className="font-bold text-amber-700 dark:text-amber-400">
                    +{xpEarned.toLocaleString("en")} XP earned
                  </span>
                )}
                <span className="ml-auto font-bold text-gray-700 dark:text-zinc-200">
                  {/* Rounded down, so 100% is only ever a finished sheet. */}
                  {Math.floor((solved / total) * 100)}%
                </span>
              </p>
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

/** More problems than this and the pieces of the bar would be too thin to tell apart. */
const MAX_PIECES = 30;
const GAP_PX = 3;

/** The bar is cut into one piece for each problem of the sheet. */
function SheetProgressBar({ solved, total, title }: { solved: number; total: number; title: string }) {
  const percent = (solved / total) * 100;
  const piece = `((100% + ${GAP_PX}px) / ${total})`;
  const mask =
    total > 1 && total <= MAX_PIECES
      ? `repeating-linear-gradient(90deg, #000 0 calc(${piece} - ${GAP_PX}px), transparent calc(${piece} - ${GAP_PX}px) calc(${piece}))`
      : undefined;

  return (
    <div
      role="progressbar"
      aria-label={`${solved} of ${total} problems solved in ${title}`}
      aria-valuenow={solved}
      aria-valuemin={0}
      aria-valuemax={total}
      className="winter-progress-track mt-2.5 h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-800"
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    >
      <div
        className={cn(
          "winter-progress-fill h-full bg-emerald-500 transition-[width] duration-500 ease-out",
          solved >= total && "winter-progress-complete"
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

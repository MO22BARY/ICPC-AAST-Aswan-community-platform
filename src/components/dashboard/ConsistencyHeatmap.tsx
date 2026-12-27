// src/components/dashboard/ConsistencyHeatmap.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { cairoDayDate, dayKeyOf } from "@/lib/server-time";
import { StatusPill } from "@/components/data-display/status-pill";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CheckCircle2, ExternalLink, Star, Target } from "lucide-react";
import { type RecentSolveItem } from "@/types";

interface ConsistencyHeatmapProps {
  activityByDate: Record<string, number>;
  recentSolves?: RecentSolveItem[];
  /** The viewer looks at his own record, so an empty one can say how to fill it. */
  own?: boolean;
}

const DAY_MS = 86_400_000;
const DEFAULT_WEEKS = 52;
/** Below this a cell is unreadable, so a long window scrolls instead of shrinking. */
const MIN_CELL_PX = 11;
const GAP_PX = 3;
const GUTTER_PX = 34;
/** Codeforces leaves Sunday, Tuesday, Thursday and Saturday unlabeled. */
const ROW_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];
const LEVEL_CLASS = [
  "bg-gray-100 dark:bg-zinc-800",
  "bg-green-200 dark:bg-green-900",
  "bg-green-400 dark:bg-green-700",
  "bg-green-600 dark:bg-green-500",
  "bg-green-800 dark:bg-green-400",
];

function levelOf(count: number): number {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

function shiftDay(day: Date, days: number): Date {
  const d = new Date(day);
  d.setDate(d.getDate() + days);
  return d;
}

interface HeatCell {
  key: string;
  count: number;
  month: string;
  label: string;
}

/** Columns start on Sunday so the weekday rows line up like Codeforces'. */
function buildCells(start: Date, end: Date, activity: Record<string, number>): HeatCell[] {
  const cursor = shiftDay(start, -start.getDay());
  const cells: HeatCell[] = [];
  while (cursor.getTime() <= end.getTime()) {
    const key = dayKeyOf(cursor);
    cells.push({
      key,
      count: activity[key] ?? 0,
      month: cursor.toLocaleDateString("en-US", { month: "short" }),
      label: cursor.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return cells;
}

function sumThrough(cutoff: string, entries: [string, number][]): number {
  return entries.reduce((total, [key, count]) => (key >= cutoff ? total + count : total), 0);
}

function longestRunThrough(cutoff: string, solvedKeys: string[]): number {
  let best = 0;
  let run = 0;
  let previous = 0;
  for (const key of solvedKeys) {
    const at = Date.parse(`${key}T12:00:00Z`);
    run = previous && at - previous === DAY_MS ? run + 1 : 1;
    if (key >= cutoff && run > best) best = run;
    previous = at;
  }
  return best;
}

export function ConsistencyHeatmap({
  activityByDate,
  recentSolves = [],
  own = false,
}: ConsistencyHeatmapProps) {
  const [year, setYear] = useState("recent");

  // On a phone the year does not fit, and the end of it is the part people came to see.
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (track.current) track.current.scrollLeft = track.current.scrollWidth;
  }, [year]);

  const { cells, monthSlots, columns, years, stats } = useMemo(() => {
    const today = cairoDayDate();
    const entries = Object.entries(activityByDate);
    const solvedKeys = entries
      .filter(([, count]) => count > 0)
      .map(([key]) => key)
      .sort();

    const firstKey = solvedKeys[0];
    const years = firstKey
      ? Array.from(
          { length: today.getFullYear() - Number(firstKey.slice(0, 4)) + 1 },
          (_, i) => String(today.getFullYear() - i)
        )
      : [];

    const windowStart =
      year === "recent"
        ? shiftDay(today, -(DEFAULT_WEEKS * 7 - 1))
        : new Date(Number(year), 0, 1, 12);
    const yearEnd = new Date(Number(year), 11, 31, 12);
    const windowEnd = yearEnd < today ? yearEnd : today;
    const built = buildCells(windowStart, windowEnd, activityByDate);

    const columnCount = Math.ceil(built.length / 7);
    const slots: (string | null)[] = [];
    let lastMonth = "";
    for (let col = 0; col < columnCount; col++) {
      const month = built[col * 7]?.month ?? "";
      const isNew = month !== lastMonth;
      if (isNew) lastMonth = month;
      slots.push(isNew ? month : null);
    }

    const yearCutoff = dayKeyOf(shiftDay(today, -364));
    const monthCutoff = dayKeyOf(shiftDay(today, -29));

    return {
      cells: built,
      monthSlots: slots,
      columns: columnCount,
      years,
      stats: [
        {
          value: entries.reduce((total, [, count]) => total + count, 0),
          word: "problem",
          caption: "solved for all time",
        },
        { value: sumThrough(yearCutoff, entries), word: "problem", caption: "solved for the last year" },
        { value: sumThrough(monthCutoff, entries), word: "problem", caption: "solved for the last month" },
        { value: longestRunThrough("0000-01-01", solvedKeys), word: "day", caption: "in a row max." },
        { value: longestRunThrough(yearCutoff, solvedKeys), word: "day", caption: "in a row for the last year" },
        { value: longestRunThrough(monthCutoff, solvedKeys), word: "day", caption: "in a row for the last month" },
      ].map((stat) => ({
        ...stat,
        unit: stat.value === 1 ? stat.word : `${stat.word}s`,
      })),
    };
  }, [activityByDate, year]);

  const trackWidth = columns * (MIN_CELL_PX + GAP_PX) - GAP_PX;
  const solvedTotal = stats[0].value;
  const displaySolves = recentSolves.slice(0, 5);

  return (
    <div className="space-y-5 font-sans">
      <div className="winter-heatmap-card rounded border border-gray-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900 sm:p-5">
        <div className="flex justify-end">
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger
              aria-label="Choose the period shown on the chart"
              className="h-8 w-[150px] rounded border-gray-300 text-xs font-medium dark:border-zinc-700"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Last 12 months</SelectItem>
              {years.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div ref={track} tabIndex={0} role="group" aria-label="Activity by week" className="overflow-x-auto pt-2">
          <div style={{ minWidth: GUTTER_PX + trackWidth }}>
            <div className="flex gap-1.5">
              <div className="w-6 shrink-0" />
              {/* Same column tracks as the cells, so each label sits over its week. */}
              <div
                className="grid min-w-0 flex-1 grid-flow-col"
                style={{ gridAutoColumns: "minmax(0, 1fr)", columnGap: `${GAP_PX}px` }}
              >
                {monthSlots.map((label, col) => (
                  <div key={col} className="relative h-3.5 min-w-0">
                    {label ? (
                      <span className="absolute left-0 top-0 whitespace-nowrap text-[10px] text-gray-500 dark:text-zinc-400">
                        {label}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-stretch gap-1.5">
              {/* Same 7 rows and gaps as the cells grid, so the labels line up. */}
              <div
                className="grid w-6 shrink-0"
                style={{ gridTemplateRows: "repeat(7, minmax(0, 1fr))", rowGap: `${GAP_PX}px` }}
              >
                {ROW_LABELS.map((label, row) => (
                  <span
                    key={row}
                    className="flex items-center justify-end text-[9px] leading-none text-gray-500 dark:text-zinc-400"
                  >
                    {label}
                  </span>
                ))}
              </div>

              <div
                role="img"
                aria-label={`${solvedTotal} accepted solves in total. Longest streak ${stats[3].value} days.`}
                className="grid min-w-0 flex-1 grid-flow-col"
                style={{
                  gridTemplateRows: "repeat(7, minmax(0, 1fr))",
                  gridAutoColumns: "minmax(0, 1fr)",
                  gap: `${GAP_PX}px`,
                }}
              >
                {cells.map((cell) => (
                  <div
                    key={cell.key}
                    title={`${cell.count} solve${cell.count === 1 ? "" : "s"} on ${cell.label}`}
                    className={cn(
                      "aspect-square w-full rounded-[2px]",
                      LEVEL_CLASS[levelOf(cell.count)]
                    )}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.caption}>
              <div className="text-xl text-gray-900 dark:text-gray-100">
                <span className="font-bold">{stat.value}</span> {stat.unit}
              </div>
              <div className="text-xs text-gray-500 dark:text-zinc-400">{stat.caption}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex items-center gap-2 border-b border-gray-100 pb-4 dark:border-zinc-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden />
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">Recent solves</h2>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="ml-auto h-7 text-xs text-sky-600 dark:text-sky-400 dark:hover:text-accent-foreground"
          >
            <a href="https://codeforces.com/problemset" target="_blank" rel="noreferrer" className="cf-nav-tab">
              <ExternalLink className="h-3.5 w-3.5" />
              Codeforces Problemset
            </a>
          </Button>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-zinc-800/60">
          {displaySolves.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No solves recorded yet"
              hint={
                own
                  ? "Link your Codeforces handle in Settings and sync, or have your coaches tick the group-sheet problems you solved."
                  : undefined
              }
            />
          ) : (
            displaySolves.map((solve, idx) => {
              const solvedDay = cairoDayDate(new Date(solve.solvedAt));
              const dateStr = solvedDay.toLocaleDateString("en-US", { month: "short", day: "numeric" });

              return (
                <div key={solve.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="w-5 shrink-0 text-center text-[11px] font-mono font-bold text-gray-500 dark:text-gray-400">
                      #{idx + 1}
                    </span>
                    {solve.source === "ticked" ? (
                      <StatusPill color="neutral" tone="translucent" className="shrink-0">
                        Ticked
                      </StatusPill>
                    ) : (
                      <StatusPill color="emerald" tone="translucent" className="shrink-0">
                        AC
                      </StatusPill>
                    )}
                    <div className="min-w-0">
                      <span className="block truncate font-bold text-gray-900 dark:text-zinc-100">
                        {solve.problemName ?? "Untitled problem"}
                      </span>
                      <span className="block text-[10px] font-mono text-gray-500 dark:text-gray-400">
                        {solve.source === "ticked" ? "Marked on" : "Solved on"} {dateStr}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {solve.problemRating != null && (
                      <StatusPill color="neutral" icon={<Star className="h-3 w-3" />}>
                        {solve.problemRating}
                      </StatusPill>
                    )}
                    {solve.problemUrl && (
                      <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-gray-500 dark:text-zinc-400 dark:hover:text-accent-foreground"
                      >
                        <a
                          href={solve.problemUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${solve.problemName ?? "problem"} on Codeforces`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

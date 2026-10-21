// src/components/dashboard/ConsistencyHeatmap.tsx
"use client";

import React, { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { StatCard } from "@/components/data-display/stat-card";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { cairoDayDate, dayKeyOf } from "@/lib/server-time";
import { type RecentSolveItem } from "@/types";
import {
  Flame,
  Trophy,
  CheckCircle2,
  ExternalLink,
  TrendingUp,
  Target,
  Star,
} from "lucide-react";

interface ConsistencyHeatmapProps {
  activityByDate: Record<string, number>;
  /** Weeks to draw. Omit to span the trainee's whole synced history. */
  weeks?: number;
  recentSolves?: RecentSolveItem[];
}

const MIN_WEEKS = 24;
const MAX_WEEKS = 104;
/** Below this a cell is unreadable, so long histories scroll instead of shrinking. */
const MIN_CELL_PX = 16;
const CELL_GAP_PX = 6;
const GUTTER_PX = 32;

/** Rows carry the weekday name; the blank slots keep every row the same height. */
const ROW_LABELS = ["Sun", "", "Tue", "", "Thu", "", "Sat"];

interface DayCell {
  date: string;
  count: number;
  formattedDate: string;
  month: string;
}

export function ConsistencyHeatmap({
  activityByDate,
  weeks: weeksProp,
  recentSolves = [],
}: ConsistencyHeatmapProps) {
  const [hoveredDay, setHoveredDay] = useState<{
    date: string;
    count: number;
    formattedDate: string;
  } | null>(null);

  const { days, weeks, monthLabels, stats, rangeLabel } = useMemo(() => {
    const today = cairoDayDate();
    const solvedKeys = Object.keys(activityByDate)
      .filter((key) => activityByDate[key] > 0)
      .sort();
    const firstSolved = solvedKeys.length
      ? cairoDayDate(new Date(`${solvedKeys[0]}T12:00:00Z`))
      : null;

    const weeksNeeded = firstSolved
      ? Math.ceil((Math.round((today.getTime() - firstSolved.getTime()) / 86_400_000) + 1) / 7) + 1
      : MIN_WEEKS;
    const weeks = Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, weeksProp ?? weeksNeeded));

    // Columns run oldest to newest, each starting on Sunday so the newest row is today.
    const dayList: DayCell[] = [];
    let totalSolves = 0;
    let activeDays = 0;
    for (let i = (weeks - 1) * 7 + today.getDay(); i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = dayKeyOf(d);
      const count = activityByDate[key] ?? 0;
      totalSolves += count;
      if (count > 0) activeDays++;
      dayList.push({
        date: key,
        count,
        month: d.toLocaleDateString("en-US", { month: "short" }),
        formattedDate: d.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
      });
    }

    // One label per column that opens a new month, kept as a sparse array so the
    // header can reuse the exact same column tracks as the cells.
    const monthSlots: (string | null)[] = [];
    let lastMonth = "";
    dayList.forEach((cell, idx) => {
      if (idx % 7 !== 0) return;
      const isNewMonth = cell.month !== lastMonth;
      if (isNewMonth) lastMonth = cell.month;
      monthSlots.push(isNewMonth ? cell.month : null);
    });

    // Today without a solve yet must not break a streak that runs through yesterday.
    let currentStreak = 0;
    const cursor = new Date(today);
    if ((activityByDate[dayKeyOf(cursor)] ?? 0) === 0) cursor.setDate(cursor.getDate() - 1);
    while ((activityByDate[dayKeyOf(cursor)] ?? 0) > 0) {
      currentStreak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    // The best streak is the trainee's record, so it scans every solved day
    // rather than the visible window. Stepping between solved keys keeps this
    // O(solved days) whatever a bad timestamp looks like.
    let longestStreak = 0;
    let run = 0;
    let previousKey = "";
    for (const key of solvedKeys) {
      const gap = previousKey
        ? Math.round(
            (Date.parse(`${key}T12:00:00Z`) - Date.parse(`${previousKey}T12:00:00Z`)) / 86_400_000
          )
        : 0;
      run = gap === 1 ? run + 1 : 1;
      if (run > longestStreak) longestStreak = run;
      previousKey = key;
    }
    longestStreak = Math.max(longestStreak, currentStreak);

    const coversHistory = !!firstSolved && dayKeyOf(firstSolved) >= dayList[0].date;
    const windowLabel = coversHistory
      ? `since ${firstSolved!.toLocaleDateString("en-US", { month: "short", year: "numeric" })}`
      : `in the last ${weeks} weeks`;

    return {
      days: dayList,
      weeks,
      monthLabels: monthSlots,
      rangeLabel: windowLabel,
      stats: {
        totalSolves,
        activeDays,
        currentStreak,
        longestStreak,
        averagePerActiveDay: activeDays ? Math.round((totalSolves / activeDays) * 10) / 10 : 0,
      },
    };
  }, [activityByDate, weeksProp]);

  function getIntensityColor(count: number) {
    if (count === 0) return "bg-gray-100 dark:bg-zinc-800/80";
    if (count === 1) return "bg-teal-200 dark:bg-teal-900";
    if (count <= 3) return "bg-teal-400 dark:bg-teal-700";
    return "bg-teal-600 dark:bg-teal-500";
  }

  const trackWidth = weeks * (MIN_CELL_PX + CELL_GAP_PX) - CELL_GAP_PX;
  // Only display solves returned by the database/Codeforces sync.
  const displaySolves = recentSolves.slice(0, 5);

  return (
    <div className="space-y-5 font-sans">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          accent="amber"
          icon={Flame}
          label="Current streak"
          value={
            <>
              {stats.currentStreak}
              <span className="ml-1 text-sm font-bold text-gray-500">days</span>
            </>
          }
          hint="days in a row, up to today"
        />

        <StatCard
          accent="teal"
          icon={Trophy}
          label="Best streak"
          value={
            <>
              {stats.longestStreak}
              <span className="ml-1 text-sm font-bold text-gray-500">days</span>
            </>
          }
          hint="all time"
        />

        <StatCard
          accent="teal"
          icon={CheckCircle2}
          label="Solved"
          value={stats.totalSolves}
          hint={`${stats.totalSolves === 1 ? "solve" : "solves"} ${rangeLabel}`}
        />

        <StatCard
          accent="sky"
          icon={Target}
          label="Active days"
          value={stats.activeDays}
          hint={`${stats.averagePerActiveDay} solves / active day`}
        />
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4 dark:border-zinc-800">
          <div>
            <SectionHeader icon={TrendingUp} title="Solving activity and consistency" />
            <p className="mt-1 text-xs text-gray-500">
              Accepted solves on your level&apos;s sheet problems, {rangeLabel}.
            </p>
          </div>

          <div className="flex min-h-7 items-center font-mono text-xs text-gray-600 dark:text-zinc-300">
            {hoveredDay ? (
              <span className="rounded border border-teal-200 bg-teal-50 px-2 py-1 dark:border-teal-900/60 dark:bg-teal-950/40">
                <span className="font-bold text-teal-700 dark:text-teal-300">
                  {hoveredDay.count} solve{hoveredDay.count !== 1 ? "s" : ""}
                </span>{" "}
                on {hoveredDay.formattedDate}
              </span>
            ) : (
              <span className="text-[11px] text-gray-400">Hover a day for details</span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto pb-1 pt-5">
          <div style={{ minWidth: GUTTER_PX + trackWidth }}>
            <div className="mb-2 flex gap-2">
              <div className="w-6 shrink-0" />
              {/* Same column tracks as the cells, so each label sits over its week. */}
              <div
                className="grid min-w-0 flex-1 grid-flow-col"
                style={{ gridAutoColumns: "minmax(0, 1fr)", columnGap: `${CELL_GAP_PX}px` }}
              >
                {monthLabels.map((label, col) => (
                  <div key={col} className="relative h-4 min-w-0">
                    {label && (
                      <span className="absolute left-0 top-0 whitespace-nowrap font-mono text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                        {label}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-stretch gap-2">
              {/* Same 7 rows and gaps as the cells grid, so labels line up exactly. */}
              <div
                className="grid w-6 shrink-0"
                style={{ gridTemplateRows: "repeat(7, minmax(0, 1fr))", gap: `${CELL_GAP_PX}px` }}
              >
                {ROW_LABELS.map((label, row) => (
                  <span
                    key={row}
                    className="flex items-center justify-end font-mono text-[9px] text-gray-400"
                  >
                    {label}
                  </span>
                ))}
              </div>

              {/* Day blocks grid: 7 rows x weeks columns */}
              <div
                role="img"
                aria-label={`${stats.totalSolves} solves across ${stats.activeDays} active days, ${rangeLabel}. Use the stats above for streaks and the recent solves list for details.`}
                className="grid min-w-0 flex-1 grid-flow-col"
                style={{
                  gridTemplateRows: "repeat(7, minmax(0, 1fr))",
                  gridAutoColumns: "minmax(0, 1fr)",
                  gap: `${CELL_GAP_PX}px`,
                }}
              >
                {days.map((d) => (
                  <div
                    key={d.date}
                    title={`${d.count} solve${d.count !== 1 ? "s" : ""} on ${d.formattedDate}`}
                    onMouseEnter={() =>
                      setHoveredDay({
                        date: d.date,
                        count: d.count,
                        formattedDate: d.formattedDate,
                      })
                    }
                    onMouseLeave={() => setHoveredDay(null)}
                    className={cn(
                      "aspect-square w-full max-w-7 rounded-[4px] transition-colors",
                      getIntensityColor(d.count)
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-3 font-mono text-[11px] text-gray-500 dark:border-zinc-800">
              <span className="hidden text-[10px] uppercase tracking-wider text-gray-400 sm:inline">
                Daily accepted solutions
              </span>
              <div className="flex items-center gap-1.5">
                <span>Less</span>
                <div className="h-3 w-3 rounded-[3px] bg-gray-100 dark:bg-zinc-800" />
                <div className="h-3 w-3 rounded-[3px] bg-teal-200 dark:bg-teal-900" />
                <div className="h-3 w-3 rounded-[3px] bg-teal-400 dark:bg-teal-700" />
                <div className="h-3 w-3 rounded-[3px] bg-teal-600 dark:bg-teal-500" />
                <span>More</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <SectionHeader
          icon={CheckCircle2}
          title="Recent solves"
          className="border-b border-gray-100 pb-4 dark:border-zinc-800"
          actions={
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-xs text-sky-600 dark:text-sky-400"
            >
              <a href="https://codeforces.com/problemset" target="_blank" rel="noreferrer">
                <ExternalLink className="h-3.5 w-3.5" />
                Codeforces Problemset
              </a>
            </Button>
          }
        />

        <div className="divide-y divide-gray-100 dark:divide-zinc-800/60">
          {displaySolves.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No solves recorded yet"
              hint="Link your Codeforces handle in Settings and sync, or have your coaches tick the group-sheet problems you solved."
            />
          ) : (
            displaySolves.map((solve, idx) => {
              const solvedDay = cairoDayDate(new Date(solve.solvedAt));
              const dateStr = solvedDay.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              });

              return (
                <div key={solve.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="w-5 shrink-0 text-center text-[11px] font-mono font-bold text-gray-400">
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
                      <span className="block text-[10px] font-mono text-gray-400">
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
                    {/* Only link solves the sync actually stored a URL for. */}
                    {solve.problemUrl && (
                      <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-gray-500 dark:text-zinc-400"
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

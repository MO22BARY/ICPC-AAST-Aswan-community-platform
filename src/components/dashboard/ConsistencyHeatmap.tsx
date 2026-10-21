// src/components/dashboard/ConsistencyHeatmap.tsx
"use client";

import React, { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { StatCard } from "@/components/data-display/stat-card";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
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
  weeks?: number;
  recentSolves?: RecentSolveItem[];
}

function toLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function ConsistencyHeatmap({
  activityByDate,
  weeks = 24,
  recentSolves = [],
}: ConsistencyHeatmapProps) {
  const [hoveredDay, setHoveredDay] = useState<{
    date: string;
    count: number;
    formattedDate: string;
  } | null>(null);

  // Generate date array for the heatmap grid (columns = weeks, rows = 7 days: Sun to Sat)
  const { days, months, stats } = useMemo(() => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = Sun, 6 = Sat
    const totalDays = (weeks - 1) * 7 + (dayOfWeek + 1);

    const dayList: { date: string; count: number; dayIndex: number; formattedDate: string }[] = [];
    let totalSolves = 0;
    let activeDays = 0;

    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = toLocalDateKey(d);
      const count = activityByDate[key] ?? 0;
      totalSolves += count;
      if (count > 0) activeDays++;

      dayList.push({
        date: key,
        count,
        dayIndex: d.getDay(),
        formattedDate: d.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
      });
    }

    // Calculate streaks
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;

    // Check backwards from today for current streak
    const checkDate = new Date(today);
    let checkingCurrent = true;

    while (checkingCurrent) {
      const key = toLocalDateKey(checkDate);
      const count = activityByDate[key] ?? 0;
      if (count > 0) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        // Allow today to not be solved yet if yesterday was solved
        if (currentStreak === 0 && checkDate.toDateString() === today.toDateString()) {
          checkDate.setDate(checkDate.getDate() - 1);
          const yestKey = toLocalDateKey(checkDate);
          if ((activityByDate[yestKey] ?? 0) > 0) {
            checkDate.setDate(checkDate.getDate() - 1);
            currentStreak = 1;
            continue;
          }
        }
        checkingCurrent = false;
      }
    }

    // Longest streak
    for (const item of dayList) {
      if (item.count > 0) {
        tempStreak++;
        if (tempStreak > longestStreak) longestStreak = tempStreak;
      } else {
        tempStreak = 0;
      }
    }

    // Extract month labels with positions
    const monthLabels: { label: string; colIndex: number }[] = [];
    let lastMonth = "";

    dayList.forEach((d, idx) => {
      const colIndex = Math.floor(idx / 7);
      const mName = new Date(d.date).toLocaleDateString("en-US", { month: "short" });
      if (mName !== lastMonth && d.dayIndex === 0) {
        monthLabels.push({ label: mName, colIndex });
        lastMonth = mName;
      }
    });

    return {
      days: dayList,
      months: monthLabels,
      stats: {
        totalSolves,
        activeDays,
        currentStreak,
        longestStreak: Math.max(longestStreak, currentStreak),
        averagePerActiveDay: activeDays ? Math.round((totalSolves / activeDays) * 10) / 10 : 0,
      },
    };
  }, [activityByDate, weeks]);

  function getIntensityColor(count: number) {
    if (count === 0) return "bg-gray-100 dark:bg-zinc-800/80";
    if (count === 1) return "bg-teal-200 dark:bg-teal-900";
    if (count <= 3) return "bg-teal-400 dark:bg-teal-700";
    return "bg-teal-600 dark:bg-teal-500";
  }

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
        />

        <StatCard
          accent="teal"
          icon={CheckCircle2}
          label="Solved"
          value={stats.totalSolves}
          hint={`in the last ${weeks} weeks`}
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
              Accepted Codeforces solves over the last {weeks} weeks.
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
          <div className="w-full min-w-[620px]">
            <div
              className="mb-2 grid gap-1.5 pl-8 text-[10px] font-mono font-semibold uppercase tracking-wider text-gray-400"
              style={{
                gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: weeks }).map((_, col) => {
                const found = months.find((m) => m.colIndex === col);
                return (
                  <div key={col} className="truncate">
                    {found?.label || ""}
                  </div>
                );
              })}
            </div>

            <div className="flex items-start gap-2">
              <div className="flex h-[132px] w-6 shrink-0 flex-col justify-between pt-1 text-[9px] font-mono text-gray-400">
                <span>Sun</span>
                <span>Tue</span>
                <span>Thu</span>
                <span>Sat</span>
              </div>

              {/* Day blocks grid: 7 rows x weeks columns */}
              <div
                className="grid min-w-0 flex-1 grid-flow-col gap-1.5"
                style={{
                  gridTemplateRows: "repeat(7, minmax(0, 1fr))",
                  gridAutoColumns: "minmax(0, 1fr)",
                }}
              >
                {days.map((d) => (
                  <div
                    key={d.date}
                    onMouseEnter={() =>
                      setHoveredDay({
                        date: d.date,
                        count: d.count,
                        formattedDate: d.formattedDate,
                      })
                    }
                    onMouseLeave={() => setHoveredDay(null)}
                    role="button"
                    tabIndex={0}
                    aria-label={`${d.count} solve${d.count !== 1 ? "s" : ""} on ${d.formattedDate}`}
                    onFocus={() =>
                      setHoveredDay({ date: d.date, count: d.count, formattedDate: d.formattedDate })
                    }
                    onBlur={() => setHoveredDay(null)}
                    className={cn(
                      "aspect-square w-full max-w-7 cursor-pointer rounded-[4px] border border-transparent transition-colors focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/30",
                      getIntensityColor(d.count)
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-3 text-[11px] font-mono text-gray-500 dark:border-zinc-800">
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
              title="No synced solves yet"
              hint="Link your Codeforces handle in Settings, then sync your accepted submissions to build your activity history."
            />
          ) : (
            displaySolves.map((solve, idx) => {
              const dateStr = new Date(solve.solvedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              });

              return (
                <div key={solve.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="w-5 shrink-0 text-center text-[11px] font-mono font-bold text-gray-400">
                      #{idx + 1}
                    </span>
                    <StatusPill color="emerald" tone="translucent" className="shrink-0">
                      AC
                    </StatusPill>
                    <div className="min-w-0">
                      <span className="block truncate font-bold text-gray-900 dark:text-zinc-100">
                        {solve.problemName ?? "Untitled problem"}
                      </span>
                      <span className="block text-[10px] font-mono text-gray-400">
                        Solved on {dateStr}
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

// src/components/dashboard/ConsistencyHeatmap.tsx
"use client";

import React, { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import {
  Flame,
  Trophy,
  CheckCircle2,
  ExternalLink,
  TrendingUp,
  Target,
  ArrowUpRight,
} from "lucide-react";

export interface RecentSolveItem {
  id: string;
  problemId?: string;
  problemName?: string;
  problemUrl?: string | null;
  problemRating?: number | null;
  solvedAt: string | Date;
}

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
    if (count === 0) return "bg-slate-100 dark:bg-slate-800/80 hover:border-slate-400";
    if (count === 1) return "bg-teal-200 dark:bg-teal-900 hover:bg-teal-300";
    if (count <= 3) return "bg-teal-400 dark:bg-teal-700 hover:bg-teal-300";
    return "bg-cyan-600 dark:bg-cyan-500 hover:bg-cyan-400";
  }

  // Only display solves returned by the database/Codeforces sync.
  const displaySolves = recentSolves.slice(0, 5);

  return (
    <div className="space-y-5 font-sans">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="group rounded-2xl border border-amber-200/70 bg-gradient-to-br from-white to-amber-50/70 p-4 shadow-sm dark:border-amber-900/40 dark:from-slate-900 dark:to-amber-950/20">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Current streak</span>
            <Flame className="h-4 w-4 fill-amber-500 text-amber-500" />
          </div>
          <div className="font-mono text-2xl font-black text-slate-900 dark:text-white">
            {stats.currentStreak}<span className="ml-1 text-sm font-bold text-slate-500">days</span>
          </div>
        </div>

        <div className="group rounded-2xl border border-violet-200/70 bg-gradient-to-br from-white to-violet-50/70 p-4 shadow-sm dark:border-violet-900/40 dark:from-slate-900 dark:to-violet-950/20">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Best streak</span>
            <Trophy className="h-4 w-4 text-violet-500" />
          </div>
          <div className="font-mono text-2xl font-black text-slate-900 dark:text-white">
            {stats.longestStreak}<span className="ml-1 text-sm font-bold text-slate-500">days</span>
          </div>
        </div>

        <div className="group rounded-2xl border border-teal-200/70 bg-gradient-to-br from-white to-teal-50/70 p-4 shadow-sm dark:border-teal-900/40 dark:from-slate-900 dark:to-teal-950/20">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Solved</span>
            <CheckCircle2 className="h-4 w-4 text-teal-500" />
          </div>
          <div className="font-mono text-2xl font-black text-slate-900 dark:text-white">{stats.totalSolves}</div>
          <p className="mt-1 text-[11px] text-slate-500">in the last {weeks} weeks</p>
        </div>

        <div className="group rounded-2xl border border-sky-200/70 bg-gradient-to-br from-white to-sky-50/70 p-4 shadow-sm dark:border-sky-900/40 dark:from-slate-900 dark:to-sky-950/20">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Active days</span>
            <Target className="h-4 w-4 text-sky-500" />
          </div>
          <div className="font-mono text-2xl font-black text-slate-900 dark:text-white">{stats.activeDays}</div>
          <p className="mt-1 text-[11px] text-slate-500">{stats.averagePerActiveDay} solves / active day</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-teal-100 p-2 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <TrendingUp className="h-4 w-4" />
              </div>
              <h3 className="text-base font-black tracking-tight text-slate-900 dark:text-white">
                Solving Activity &amp; Consistency
              </h3>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Your accepted Codeforces solutions over the last {weeks} weeks.
            </p>
          </div>

          <div className="flex min-h-7 items-center text-xs font-mono text-slate-600 dark:text-slate-300">
            {hoveredDay ? (
              <span className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 dark:border-teal-900/60 dark:bg-teal-950/40">
                <span className="font-bold text-teal-700 dark:text-teal-300">
                  {hoveredDay.count} solve{hoveredDay.count !== 1 ? "s" : ""}
                </span>{" "}
                on {hoveredDay.formattedDate}
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">Select a day to see details</span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto pb-1 pt-5">
          <div className="w-full min-w-[620px]">
            <div
              className="mb-2 grid gap-1.5 pl-8 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400"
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
              <div className="flex h-[132px] w-6 shrink-0 flex-col justify-between pt-1 text-[9px] font-mono text-slate-400">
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

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] font-mono text-slate-500 dark:border-slate-800">
              <span className="hidden text-[10px] uppercase tracking-wider text-slate-400 sm:inline">
                Daily accepted solutions
              </span>
              <div className="flex items-center gap-1.5">
                <span>Less</span>
              <div className="h-3 w-3 rounded-[3px] bg-slate-100 dark:bg-slate-800" />
              <div className="h-3 w-3 rounded-[3px] bg-teal-200 dark:bg-teal-900" />
              <div className="h-3 w-3 rounded-[3px] bg-teal-400 dark:bg-teal-700" />
              <div className="h-3 w-3 rounded-[3px] bg-cyan-600 dark:bg-cyan-500" />
                <span>More</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-teal-600" />
            <h4 className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
              <span>Recent solves</span>
              <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-mono font-bold text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
                {displaySolves.length} of 5
              </span>
            </h4>
          </div>
          <a
            href="https://codeforces.com/problemset"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-[11px] font-bold text-sky-600 hover:underline dark:text-sky-400"
          >
            <span>Codeforces Problemset</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-zinc-800/60">
          {displaySolves.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-400 dark:bg-slate-800">
                <Target className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No synced solves yet</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Link your Codeforces handle in Settings, then sync your accepted submissions to start your activity history.
              </p>
            </div>
          ) : displaySolves.map((solve, idx) => {
            const dateStr =
              solve.solvedAt instanceof Date
                ? solve.solvedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })
                : new Date(solve.solvedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });

            const problemUrl =
              solve.problemUrl ||
              (solve.problemId
                ? `https://codeforces.com/problemset/problem/${solve.problemId.replace(/[^0-9]/g, "") || "4"}/${solve.problemId.replace(/[^A-Za-z]/g, "") || "A"}`
                : "https://codeforces.com/problemset");

            return (
              <div
                key={solve.id}
                className="group flex items-center justify-between gap-3 border-b border-slate-100 py-3 text-xs last:border-0 dark:border-slate-800"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 shrink-0 text-center text-[11px] font-mono font-bold text-slate-400">
                    #{idx + 1}
                  </span>
                  <span className="shrink-0 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-mono font-bold text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
                    AC
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate font-bold text-slate-900 dark:text-slate-100">
                      {solve.problemName || `Problem ${solve.problemId}`}
                    </span>
                    <span className="block text-[10px] font-mono text-slate-400">
                      Solved on {dateStr}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {solve.problemRating && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-mono font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      ★ {solve.problemRating}
                    </span>
                  )}
                  <a
                    href={problemUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-sky-600 dark:hover:bg-slate-800 dark:hover:text-sky-400"
                    title="View Problem on Codeforces"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 dark:text-slate-600" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

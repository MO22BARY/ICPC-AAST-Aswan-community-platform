// src/components/master-plan/MasterScoreboard.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  TraineeMasterRecord,
  MasterXpTransaction,
} from "@/lib/master-plan-data";
import {
  Trophy,
  Crown,
  Search,
  Zap,
} from "lucide-react";

interface MasterScoreboardProps {
  trainees: TraineeMasterRecord[];
  transactions?: MasterXpTransaction[];
  onOpenAttendance?: () => void;
  onOpenVerify?: () => void;
  onOpenPuzzle?: () => void;
}

export function MasterScoreboard({
  trainees,
}: MasterScoreboardProps) {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");

  // Filter and sort trainees strictly by XP — exclude admins
  const sortedTrainees = useMemo(() => {
    // Strictly exclude any admin or super admin from the scoreboard
    let list = trainees.filter((t) => {
      const roleStr = String(t.role || "").toUpperCase();
      if (roleStr === "ADMIN" || roleStr === "SUPER_ADMIN") return false;
      if (t.email?.toLowerCase().includes("admin")) return false;
      if (t.cfHandle?.toLowerCase().includes("admin")) return false;
      return true;
    });

    // Filter by group if selected
    if (groupFilter !== "all") {
      list = list.filter(
        (t) =>
          t.group?.toLowerCase().includes(groupFilter.toLowerCase()) ||
          String(t.level) === groupFilter
      );
    }

    // Filter by search query (name or handle)
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.cfHandle.toLowerCase().includes(q)
      );
    }

    // Sort strictly by total XP descending
    list.sort((a, b) => (b.totalXp || 0) - (a.totalXp || 0));

    return list;
  }, [trainees, groupFilter, search]);

  const topThree = sortedTrainees.slice(0, 3);

  return (
    <div className="space-y-4 font-sans">
      {/* ========================================================
       * 1. HEADER (CLEAN & MINIMALIST)
       * ======================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              Community Standings
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono font-medium">
                Ranked by XP
              </span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live standings based purely on completed tasks, consistency streaks, and verified solves.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto font-mono text-xs">
          <span className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
            {sortedTrainees.length} {sortedTrainees.length === 1 ? "Trainee" : "Trainees"}
          </span>
        </div>
      </div>

      {/* ========================================================
       * 2. TOP 3 PODIUM (ONLY ESSENTIALS: NAME, HANDLE, GROUP, XP)
       * ======================================================== */}
      {topThree.length >= 3 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* 2nd Place */}
          <div className="order-2 sm:order-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center shadow-xs flex flex-col justify-between space-y-3">
            <div className="space-y-1.5">
              <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold font-mono">
                2
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                  {topThree[1].name}
                </h3>
                <span className="text-xs font-mono text-sky-600 dark:text-sky-400 block truncate">
                  @{topThree[1].cfHandle}
                </span>
              </div>
              <span className="inline-block text-[11px] text-slate-500 dark:text-slate-400">
                {topThree[1].group}
              </span>
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span>{topThree[1].totalXp.toLocaleString()} XP</span>
              </div>
            </div>
          </div>

          {/* 1st Place (Champion) */}
          <div className="order-1 sm:order-2 rounded-xl border-2 border-amber-400/80 dark:border-amber-500/60 bg-amber-50/30 dark:bg-amber-950/20 p-4 text-center shadow-xs flex flex-col justify-between space-y-3">
            <div className="space-y-1.5">
              <div className="inline-flex items-center justify-center text-amber-500">
                <Crown className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100 truncate">
                  {topThree[0].name}
                </h3>
                <span className="text-xs font-mono text-amber-600 dark:text-amber-400 font-bold block truncate">
                  @{topThree[0].cfHandle}
                </span>
              </div>
              <span className="inline-block text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                {topThree[0].group}
              </span>
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 font-mono font-extrabold text-base text-amber-600 dark:text-amber-400 shadow-xs">
                <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span>{topThree[0].totalXp.toLocaleString()} XP</span>
              </div>
            </div>
          </div>

          {/* 3rd Place */}
          <div className="order-3 sm:order-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center shadow-xs flex flex-col justify-between space-y-3">
            <div className="space-y-1.5">
              <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-800/80 text-white text-xs font-bold font-mono">
                3
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                  {topThree[2].name}
                </h3>
                <span className="text-xs font-mono text-sky-600 dark:text-sky-400 block truncate">
                  @{topThree[2].cfHandle}
                </span>
              </div>
              <span className="inline-block text-[11px] text-slate-500 dark:text-slate-400">
                {topThree[2].group}
              </span>
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span>{topThree[2].totalXp.toLocaleString()} XP</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
       * 3. SIMPLE CONTROLS: SEARCH & GROUP FILTER
       * ======================================================== */}
      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Search bar */}
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              placeholder="Search by name or CF handle..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-amber-500 focus:border-amber-500 font-mono placeholder:text-slate-400"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
          </div>

          {/* Group filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Group:</span>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-medium focus:outline-hidden focus:ring-1 focus:ring-amber-500"
            >
              <option value="all">All Groups</option>
              <option value="Beginners">Beginners</option>
              <option value="0.5">Level 0.5 (Accelerated)</option>
              <option value="Intermediate">Intermediate</option>
            </select>
          </div>
        </div>
      </div>

      {/* ========================================================
       * 4. CLEAN SCOREBOARD TABLE (ONLY: #, TRAINEE, GROUP, XP)
       * ======================================================== */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 font-semibold">
                <th className="py-3 px-4 w-14 text-center font-mono">#</th>
                <th className="py-3 px-4">Trainee</th>
                <th className="py-3 px-4">Group</th>
                <th className="py-3 px-4 text-right font-mono w-32">Total XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {sortedTrainees.map((trainee, idx) => {
                const rank = idx + 1;

                return (
                  <tr
                    key={trainee.id}
                    className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                      rank <= 3 ? "bg-amber-50/20 dark:bg-amber-950/10" : ""
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-3 px-4 text-center font-mono font-bold">
                      {rank <= 3 ? (
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                            rank === 1
                              ? "bg-amber-400 text-amber-950"
                              : rank === 2
                              ? "bg-slate-300 text-slate-800 dark:bg-slate-700 dark:text-slate-100"
                              : "bg-amber-800 text-white"
                          }`}
                        >
                          {rank}
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">{rank}</span>
                      )}
                    </td>

                    {/* Trainee: Name & Handle */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center font-mono text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
                          {trainee.name ? trainee.name.slice(0, 2).toUpperCase() : trainee.cfHandle.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                            {trainee.name}
                          </div>
                          <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400 truncate">
                            @{trainee.cfHandle}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Group */}
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {trainee.group}
                      </span>
                    </td>

                    {/* Total XP */}
                    <td className="py-3 px-4 text-right font-mono">
                      <div className="inline-flex items-center gap-1.5 font-extrabold text-sm text-amber-600 dark:text-amber-400">
                        <Zap className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        <span>{trainee.totalXp.toLocaleString()} XP</span>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {sortedTrainees.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-400 text-xs">
                    No trainees found matching your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

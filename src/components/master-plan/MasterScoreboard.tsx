// src/components/master-plan/MasterScoreboard.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  TraineeMasterRecord,
  MasterXpTransaction,
} from "@/lib/master-plan-data";
import { getRankTier } from "@/lib/codeforces-data";
import {
  Trophy,
  Crown,
  Search,
  CheckCircle2,
  Calendar,
  Building2,
  Users,
  Check,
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
  onOpenAttendance,
  onOpenVerify,
  onOpenPuzzle,
}: MasterScoreboardProps) {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"rating" | "solved" | "attendance" | "score">("rating");

  // Helper to compute total solved problems cleanly
  const getSolvedCount = (t: TraineeMasterRecord) => {
    return (t.sheetsCompleted * 6) + t.puzzlesSolved + Math.max(0, Math.floor((t.cfRating - 800) / 25));
  };

  // Filtered and sorted trainees
  const sortedTrainees = useMemo(() => {
    let list = [...trainees];

    if (groupFilter !== "all") {
      list = list.filter(
        (t) =>
          t.group?.toLowerCase().includes(groupFilter.toLowerCase()) ||
          String(t.level) === groupFilter
      );
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.cfHandle.toLowerCase().includes(q) ||
          t.group?.toLowerCase().includes(q) ||
          (t.room && t.room.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      if (sortBy === "rating") return b.cfRating - a.cfRating;
      if (sortBy === "solved") return getSolvedCount(b) - getSolvedCount(a);
      if (sortBy === "attendance") return b.sessionsAttended - a.sessionsAttended;
      if (sortBy === "score") return b.totalXp - a.totalXp;
      return 0;
    });

    return list;
  }, [trainees, groupFilter, search, sortBy]);

  const topThree = sortedTrainees.slice(0, 3);

  return (
    <div className="space-y-4 font-sans">
      {/* ========================================================
       * 1. SIMPLE COMMUNITY BANNER
       * ======================================================== */}
      <div className="rounded border border-blue-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <h2 className="text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100">
                ICPC AAST Aswan — Community Scoreboard
              </h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Real-time rankings across all 3 training labs. Track Codeforces rating, solved problems, and lab attendance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/50 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Room 101: Beginners
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Room 102: Level 0.5
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-900/50 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
              Room 201: Intermediate
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================
       * 2. TOP 3 PODIUM
       * ======================================================== */}
      {topThree.length >= 3 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* 2nd Place */}
          <div className="order-2 sm:order-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3.5 text-center shadow-xs space-y-1.5">
            <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-200 dark:bg-zinc-800 text-gray-800 dark:text-gray-200 text-xs font-bold font-mono">
              2
            </div>
            <div>
              <span
                className="font-bold text-sm font-mono block"
                style={{ color: getRankTier(topThree[1].cfRating).colorHex }}
              >
                {topThree[1].cfHandle}
              </span>
              <span className="text-xs text-gray-600 dark:text-gray-400">
                {topThree[1].name}
              </span>
            </div>
            <div className="text-[11px] text-gray-500 font-mono">
              {topThree[1].group} • {topThree[1].room}
            </div>
            <div className="text-xs font-bold text-gray-800 dark:text-gray-200 font-mono">
              {topThree[1].cfRating} Rating • {getSolvedCount(topThree[1])} Solved
            </div>
          </div>

          {/* 1st Place */}
          <div className="order-1 sm:order-2 rounded border-2 border-amber-400 dark:border-amber-600/80 bg-amber-50/30 dark:bg-amber-950/20 p-4 text-center shadow-xs space-y-1.5">
            <div className="flex items-center justify-center gap-1 text-amber-500">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <span
                className="font-extrabold text-base font-mono block"
                style={{ color: getRankTier(topThree[0].cfRating).colorHex }}
              >
                {topThree[0].cfHandle}
              </span>
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                {topThree[0].name}
              </span>
            </div>
            <div className="text-[11px] text-gray-500 font-mono">
              {topThree[0].group} • {topThree[0].room}
            </div>
            <div className="text-sm font-extrabold text-amber-600 dark:text-amber-400 font-mono">
              {topThree[0].cfRating} Rating • {getSolvedCount(topThree[0])} Solved
            </div>
          </div>

          {/* 3rd Place */}
          <div className="order-3 sm:order-3 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3.5 text-center shadow-xs space-y-1.5">
            <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-700 text-white text-xs font-bold font-mono">
              3
            </div>
            <div>
              <span
                className="font-bold text-sm font-mono block"
                style={{ color: getRankTier(topThree[2].cfRating).colorHex }}
              >
                {topThree[2].cfHandle}
              </span>
              <span className="text-xs text-gray-600 dark:text-gray-400">
                {topThree[2].name}
              </span>
            </div>
            <div className="text-[11px] text-gray-500 font-mono">
              {topThree[2].group} • {topThree[2].room}
            </div>
            <div className="text-xs font-bold text-gray-800 dark:text-gray-200 font-mono">
              {topThree[2].cfRating} Rating • {getSolvedCount(topThree[2])} Solved
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
       * 3. FILTER & SEARCH CONTROLS
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              placeholder="Search by name, CF handle, or lab..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-7 pr-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-gray-800 dark:text-gray-100 focus:outline-hidden focus:border-blue-600 font-mono"
            />
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-2 pointer-events-none" />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Group filter */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-gray-500 font-semibold">Group:</span>
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="text-xs px-2 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-medium"
              >
                <option value="all">All Groups</option>
                <option value="Beginners">Beginners (Level 0)</option>
                <option value="Level 0.5">Level 0.5 (Accelerated)</option>
                <option value="Intermediate">Intermediate (Level 1)</option>
              </select>
            </div>

            {/* Sort by */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-gray-500 font-semibold">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="text-xs px-2 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-medium"
              >
                <option value="rating">Codeforces Rating</option>
                <option value="solved">Problems Solved</option>
                <option value="attendance">Lab Attendance</option>
                <option value="score">Community Score</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
       * 4. MAIN SCOREBOARD TABLE
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse font-sans">
            <thead>
              <tr className="bg-[#f0f0f0] dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-b border-gray-300 dark:border-zinc-700 font-bold">
                <th className="py-2.5 px-3 w-10 text-center font-mono">#</th>
                <th className="py-2.5 px-3">Trainee / CF Handle</th>
                <th className="py-2.5 px-3 text-center font-mono">Group & Lab</th>
                <th className="py-2.5 px-2.5 w-28 text-center font-mono">CF Rating</th>
                <th className="py-2.5 px-3 text-center w-24 font-mono text-[11px]">
                  Solved
                </th>
                <th className="py-2.5 px-3 text-center w-24 font-mono text-[11px]">
                  Attendance
                </th>
                <th className="py-2.5 px-3 text-center w-20">Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-zinc-800 text-xs">
              {sortedTrainees.map((trainee, idx) => {
                const rank = idx + 1;
                const tier = getRankTier(trainee.cfRating);
                const solvedCount = getSolvedCount(trainee);

                return (
                  <tr
                    key={trainee.id}
                    className={`hover:bg-blue-50/60 dark:hover:bg-zinc-800/60 transition-colors ${
                      idx % 2 === 1 ? "bg-gray-50/40 dark:bg-zinc-950/20" : ""
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-gray-500">
                      {rank <= 3 ? (
                        <span
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold ${
                            rank === 1
                              ? "bg-amber-400 text-amber-950"
                              : rank === 2
                              ? "bg-gray-300 text-gray-800"
                              : "bg-amber-700 text-white"
                          }`}
                        >
                          {rank}
                        </span>
                      ) : (
                        rank
                      )}
                    </td>

                    {/* Trainee & CF Handle */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-7 h-7 rounded flex items-center justify-center font-mono text-white text-[11px] font-bold shrink-0"
                          style={{ backgroundColor: tier.colorHex }}
                        >
                          {trainee.cfHandle.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold font-mono text-xs truncate">
                            <span style={{ color: tier.colorHex }}>
                              {trainee.cfHandle}
                            </span>
                          </div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                            {trainee.name}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Group & Lab */}
                    <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                      <span className="font-semibold text-gray-800 dark:text-gray-200">
                        {trainee.group}
                      </span>
                      <span className="block text-[10px] text-gray-500">
                        {trainee.room || "Lab A"}
                      </span>
                    </td>

                    {/* CF Rating */}
                    <td className="py-2.5 px-2.5 text-center font-mono">
                      <span
                        className="font-bold text-xs"
                        style={{ color: tier.colorHex }}
                      >
                        {trainee.cfRating}
                      </span>
                      <span className="block text-[10px] text-gray-500">
                        {tier.title}
                      </span>
                    </td>

                    {/* Solved Problems */}
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-gray-800 dark:text-gray-200">
                      {solvedCount}
                    </td>

                    {/* Attendance */}
                    <td className="py-2.5 px-3 text-center font-mono text-gray-700 dark:text-gray-300">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {trainee.sessionsAttended}
                      </span>{" "}
                      <span className="text-[10px] text-gray-400">sessions</span>
                    </td>

                    {/* Verified Handle */}
                    <td className="py-2.5 px-3 text-center">
                      {trainee.isVerified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                          <Check className="w-3.5 h-3.5" />
                          <span>Yes</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-gray-400">
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {sortedTrainees.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-500 text-xs">
                    No trainees found matching your filter criteria.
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

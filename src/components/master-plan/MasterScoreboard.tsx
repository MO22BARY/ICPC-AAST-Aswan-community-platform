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
  Medal,
  Search,
  Filter,
  CheckCircle2,
  ExternalLink,
  History,
  Sparkles,
  Zap,
  Calendar,
  BookOpen,
  Layers,
  ArrowUpDown,
} from "lucide-react";

interface MasterScoreboardProps {
  trainees: TraineeMasterRecord[];
  transactions: MasterXpTransaction[];
  onOpenAttendance?: () => void;
  onOpenVerify?: () => void;
  onOpenPuzzle?: () => void;
}

export function MasterScoreboard({
  trainees,
  transactions,
  onOpenAttendance,
  onOpenVerify,
  onOpenPuzzle,
}: MasterScoreboardProps) {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"totalXp" | "cfRating" | "attendanceXp" | "sheetsXp" | "contestsXp">("totalXp");
  const [selectedTraineeForLogs, setSelectedTraineeForLogs] = useState<TraineeMasterRecord | null>(null);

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
      if (sortBy === "totalXp") return b.totalXp - a.totalXp;
      if (sortBy === "cfRating") return b.cfRating - a.cfRating;
      if (sortBy === "attendanceXp") return b.attendanceXp - a.attendanceXp;
      if (sortBy === "sheetsXp") return b.sheetsXp - a.sheetsXp;
      if (sortBy === "contestsXp") return b.contestsXp - a.contestsXp;
      return 0;
    });

    return list;
  }, [trainees, groupFilter, search, sortBy]);

  const topThree = sortedTrainees.slice(0, 3);

  // Transactions for selected trainee
  const traineeTransactions = useMemo(() => {
    if (!selectedTraineeForLogs) return [];
    return transactions.filter(
      (tx) =>
        tx.traineeId === selectedTraineeForLogs.id ||
        tx.traineeHandle.toLowerCase() === selectedTraineeForLogs.cfHandle.toLowerCase()
    );
  }, [transactions, selectedTraineeForLogs]);

  return (
    <div className="space-y-5 font-sans">
      {/* ========================================================
       * 1. XP RULES BANNER (ICPC AAST ASWAN MASTER PLAN)
       * ======================================================== */}
      <div className="rounded border border-blue-300 dark:border-blue-900/60 bg-blue-50/80 dark:bg-blue-950/40 p-4 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 dark:border-blue-900/60 pb-2">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
            <h3 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-gray-100">
              ICPC AAST Aswan Scoreboard — Master Plan XP Logic
            </h3>
          </div>
          <span className="text-[11px] font-mono text-blue-700 dark:text-blue-300 font-bold bg-white dark:bg-blue-900/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
            Season 2026 Active
          </span>
        </div>

        {/* 4 Pillars of XP Rules */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px] leading-relaxed">
          <div className="bg-white/80 dark:bg-zinc-900/80 p-2.5 rounded border border-blue-100 dark:border-zinc-800 space-y-1">
            <div className="font-bold text-blue-700 dark:text-sky-400 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>1. Attendance (الحضور)</span>
            </div>
            <ul className="text-gray-600 dark:text-gray-300 text-[10px] space-y-0.5 pl-1">
              <li>• Session Attendance: <strong className="text-green-600">+30 XP</strong></li>
              <li>• Intensive Bootcamp: <strong className="text-green-600">+50 XP</strong></li>
              <li>• Active in Session: <strong className="text-green-600">+5 XP</strong></li>
            </ul>
          </div>

          <div className="bg-white/80 dark:bg-zinc-900/80 p-2.5 rounded border border-blue-100 dark:border-zinc-800 space-y-1">
            <div className="font-bold text-teal-700 dark:text-teal-400 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              <span>2. Private Sheets (الشيتات)</span>
            </div>
            <ul className="text-gray-600 dark:text-gray-300 text-[10px] space-y-0.5 pl-1">
              <li>• Regular Problem: <strong className="text-green-600">+10 XP</strong></li>
              <li>• Challenge Problem: <strong className="text-green-600">+20 XP</strong></li>
              <li>• Sheet Completion: <strong className="text-green-600">+50 XP</strong></li>
            </ul>
          </div>

          <div className="bg-white/80 dark:bg-zinc-900/80 p-2.5 rounded border border-blue-100 dark:border-zinc-800 space-y-1">
            <div className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              <span>3. Contests (الكونتستات)</span>
            </div>
            <ul className="text-gray-600 dark:text-gray-300 text-[10px] space-y-0.5 pl-1">
              <li>• Participation: <strong className="text-green-600">+40 XP</strong></li>
              <li>• Solve during contest: <strong className="text-green-600">+15 XP</strong></li>
              <li>• Upsolving: <strong className="text-green-600">+10 XP</strong></li>
              <li>• Podiums: <strong className="text-amber-600">+100 / +75 / +50</strong></li>
            </ul>
          </div>

          <div className="bg-white/80 dark:bg-zinc-900/80 p-2.5 rounded border border-blue-100 dark:border-zinc-800 space-y-1">
            <div className="font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>4. Gamification & Hub</span>
            </div>
            <ul className="text-gray-600 dark:text-gray-300 text-[10px] space-y-0.5 pl-1">
              <li>• Daily Puzzle: <strong className="text-green-600">+15 XP</strong></li>
              <li>• Material MCQ: <strong className="text-green-600">+15 XP</strong></li>
              <li>• First-to-solve: <strong className="text-green-600">+5 XP</strong></li>
            </ul>
          </div>
        </div>
      </div>

      {/* ========================================================
       * 2. TOP 3 PODIUM
       * ======================================================== */}
      {topThree.length >= 3 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {/* 2nd Place */}
          <div className="order-2 sm:order-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3.5 text-center shadow-xs space-y-1.5 relative overflow-hidden">
            <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-200 text-gray-800 text-xs font-bold font-mono">
              2
            </div>
            <div>
              <span
                className="font-bold text-sm font-mono block hover:underline cursor-pointer"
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
            <div className="text-base font-extrabold text-blue-700 dark:text-sky-400 font-mono">
              {topThree[1].totalXp} XP
            </div>
          </div>

          {/* 1st Place */}
          <div className="order-1 sm:order-2 rounded border-2 border-amber-400 dark:border-amber-600/80 bg-amber-50/40 dark:bg-amber-950/20 p-4 text-center shadow-sm space-y-1.5 relative overflow-hidden">
            <div className="flex items-center justify-center gap-1 text-amber-500">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <span
                className="font-extrabold text-base font-mono block hover:underline cursor-pointer"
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
            <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400 font-mono">
              {topThree[0].totalXp} XP
            </div>
          </div>

          {/* 3rd Place */}
          <div className="order-3 sm:order-3 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3.5 text-center shadow-xs space-y-1.5 relative overflow-hidden">
            <div className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-700 text-white text-xs font-bold font-mono">
              3
            </div>
            <div>
              <span
                className="font-bold text-sm font-mono block hover:underline cursor-pointer"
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
            <div className="text-base font-extrabold text-blue-700 dark:text-sky-400 font-mono">
              {topThree[2].totalXp} XP
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
       * 3. FILTER & SEARCH CONTROLS
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3 shadow-xs space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              placeholder="Search trainee name, CF handle, or group..."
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
              <span className="text-[11px] text-gray-500">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="text-xs px-2 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-medium"
              >
                <option value="totalXp">Total XP</option>
                <option value="cfRating">CF Rating</option>
                <option value="attendanceXp">Attendance XP</option>
                <option value="sheetsXp">Sheets XP</option>
                <option value="contestsXp">Contests XP</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
       * 4. MAIN SCOREBOARD TABLE (CODEFORCES STYLED)
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse font-sans">
            <thead>
              <tr className="bg-[#f0f0f0] dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-b border-gray-300 dark:border-zinc-700 font-bold">
                <th className="py-2.5 px-3 w-10 text-center font-mono">#</th>
                <th className="py-2.5 px-3">Trainee / CF Handle</th>
                <th className="py-2.5 px-3 text-center font-mono">Group & Room</th>
                <th className="py-2.5 px-2.5 w-24 text-center font-mono">CF Rating</th>
                <th className="py-2.5 px-2 text-center w-16 font-mono text-[11px]" title="Attendance XP (+30 / +50 / +5)">
                  Attend
                </th>
                <th className="py-2.5 px-2 text-center w-16 font-mono text-[11px]" title="Sheets XP (+10 / +20 / +50)">
                  Sheets
                </th>
                <th className="py-2.5 px-2 text-center w-16 font-mono text-[11px]" title="Contests XP (+40 / +15 / +10 / podiums)">
                  Contests
                </th>
                <th className="py-2.5 px-2 text-center w-16 font-mono text-[11px]" title="Daily Puzzle (+15)">
                  Puzzle
                </th>
                <th className="py-2.5 px-2.5 w-24 text-right font-mono font-extrabold text-blue-700 dark:text-sky-400">
                  Total XP
                </th>
                <th className="py-2.5 px-3 w-16 text-center">Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-zinc-800 text-xs">
              {sortedTrainees.map((trainee, idx) => {
                const rank = idx + 1;
                const tier = getRankTier(trainee.cfRating);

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

                    {/* Trainee Details */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-6 h-6 rounded flex items-center justify-center text-[11px] font-bold font-mono text-white shrink-0"
                          style={{ backgroundColor: tier.colorHex }}
                        >
                          {trainee.cfHandle.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 leading-tight">
                            <span
                              className="font-bold font-mono hover:underline cursor-pointer"
                              style={{ color: tier.colorHex }}
                            >
                              {trainee.cfHandle}
                            </span>
                            {trainee.isVerified ? (
                              <span
                                className="text-[10px] text-green-600 dark:text-green-400 font-bold"
                                title="Verified Codeforces Account"
                              >
                                ✓
                              </span>
                            ) : (
                              <span
                                className="text-[10px] text-amber-500 font-bold cursor-pointer"
                                title="Unverified handle - click to verify"
                                onClick={onOpenVerify}
                              >
                                ⚠
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {trainee.name}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Group & Room */}
                    <td className="py-2.5 px-3 text-center font-mono text-[11px] font-semibold text-blue-700 dark:text-sky-400">
                      <div>
                        {trainee.group}
                      </div>
                      {trainee.room && (
                        <div className="text-[10px] text-gray-400 font-sans mt-0.5">
                          📍 {trainee.room}
                        </div>
                      )}
                    </td>

                    {/* Codeforces Rating */}
                    <td
                      className="py-2.5 px-2.5 text-center font-mono font-bold"
                      style={{ color: tier.colorHex }}
                    >
                      {trainee.cfRating}
                    </td>

                    {/* Attendance XP */}
                    <td className="py-2.5 px-2 text-center font-mono text-gray-700 dark:text-gray-300">
                      +{trainee.attendanceXp}
                    </td>

                    {/* Sheets XP */}
                    <td className="py-2.5 px-2 text-center font-mono text-gray-700 dark:text-gray-300">
                      +{trainee.sheetsXp}
                    </td>

                    {/* Contests XP */}
                    <td className="py-2.5 px-2 text-center font-mono text-gray-700 dark:text-gray-300">
                      +{trainee.contestsXp}
                    </td>

                    {/* Daily Puzzle XP */}
                    <td className="py-2.5 px-2 text-center font-mono text-gray-700 dark:text-gray-300">
                      +{trainee.dailyPuzzleXp}
                    </td>

                    {/* Total XP */}
                    <td className="py-2.5 px-2.5 text-right font-mono font-extrabold text-blue-700 dark:text-sky-400 text-sm">
                      {trainee.totalXp}
                    </td>

                    {/* Actions: View Log */}
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => setSelectedTraineeForLogs(trainee)}
                        className="p-1 rounded hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-500 hover:text-blue-600 transition-colors cursor-pointer"
                        title="View XP Transaction History"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================
       * XP HISTORY MODAL / AUDIT TRAIL FOR SELECTED TRAINEE
       * ======================================================== */}
      {selectedTraineeForLogs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="max-w-xl w-full bg-white dark:bg-zinc-900 rounded-md border border-gray-300 dark:border-zinc-700 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col font-sans">
            {/* Modal Header */}
            <div className="bg-[#f0f0f0] dark:bg-zinc-800 px-4 py-2.5 border-b border-gray-300 dark:border-zinc-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                <span className="font-bold text-xs sm:text-sm text-gray-800 dark:text-gray-100">
                  XP Transaction Audit: {selectedTraineeForLogs.name} ({selectedTraineeForLogs.cfHandle})
                </span>
              </div>
              <button
                onClick={() => setSelectedTraineeForLogs(null)}
                className="text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 font-bold px-1.5 py-0.5 rounded cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 overflow-y-auto space-y-3 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded bg-gray-50 dark:bg-zinc-950 border border-gray-200 dark:border-zinc-800 font-mono">
                <div>
                  <span className="text-gray-500 text-[11px]">Total XP Accrued:</span>{" "}
                  <strong className="text-blue-700 dark:text-sky-400 text-sm">
                    {selectedTraineeForLogs.totalXp} XP
                  </strong>
                </div>
                <div>
                  <span className="text-gray-500 text-[11px]">Verified:</span>{" "}
                  <strong className={selectedTraineeForLogs.isVerified ? "text-green-600" : "text-amber-500"}>
                    {selectedTraineeForLogs.isVerified ? "YES" : "NO"}
                  </strong>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-gray-700 dark:text-gray-300 text-[11px] uppercase tracking-wider">
                  Transaction Log Entries
                </h4>
                {traineeTransactions.length === 0 ? (
                  <p className="text-gray-500 text-[11px] py-4 text-center">
                    No individual transaction history recorded yet for this session.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-zinc-800 border border-gray-200 dark:border-zinc-800 rounded">
                    {traineeTransactions.map((tx) => (
                      <div key={tx.id} className="p-2.5 flex items-center justify-between gap-3 text-[11px]">
                        <div>
                          <div className="font-semibold text-gray-800 dark:text-gray-200">
                            {tx.reason}
                          </div>
                          <div className="text-[10px] text-gray-400 font-mono" suppressHydrationWarning>
                            {new Date(tx.createdAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                              timeZone: "UTC",
                            })} UTC • {tx.type}
                          </div>
                        </div>
                        <div className="font-mono font-bold text-green-600 dark:text-green-400 text-xs shrink-0">
                          +{tx.amount} XP
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 dark:bg-zinc-800/60 px-4 py-2 border-t border-gray-300 dark:border-zinc-700 flex justify-end">
              <button
                onClick={() => setSelectedTraineeForLogs(null)}
                className="px-3 py-1 bg-gray-200 dark:bg-zinc-700 hover:bg-gray-300 text-gray-800 dark:text-gray-100 rounded text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

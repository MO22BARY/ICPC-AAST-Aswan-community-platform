// src/components/codeforces/CodeforcesSidebar.tsx
"use client";

import React, { useState } from "react";
import {
  SAMPLE_TOP_USERS,
  SAMPLE_RECENT_ACTIONS,
  getRankTier,
  CFTopUser,
} from "@/lib/codeforces-data";
import { NavTab } from "./CodeforcesNavbar";
import { Search, Trophy, CheckCircle2, Clock, AlertCircle, Sparkles, Zap, ShieldCheck } from "lucide-react";

interface CodeforcesSidebarProps {
  onSelectUser?: (handle: string) => void;
  onOpenSubmit?: (problemId?: string) => void;
  onNavigateTab?: (tab: NavTab) => void;
}

export function CodeforcesSidebar({
  onSelectUser,
  onOpenSubmit,
  onNavigateTab,
}: CodeforcesSidebarProps) {
  const [handleQuery, setHandleQuery] = useState("");
  const [searchedUser, setSearchedUser] = useState<CFTopUser | null>(null);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleQuery.trim()) return;

    const found = SAMPLE_TOP_USERS.find(
      (u) => u.handle.toLowerCase() === handleQuery.trim().toLowerCase()
    );

    if (found) {
      setSearchedUser(found);
    } else {
      setSearchedUser({
        rank: 99,
        handle: handleQuery.trim(),
        rating: 1420,
        maxRating: 1490,
        solved: 310,
        squad: "AASTMT Aswan",
        avatar: "",
      });
    }
  };

  return (
    <aside className="w-full space-y-4 font-sans text-xs">
      {/* ========================================================
       * 1. PAY ATTENTION (.roundbox)
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="bg-[#f0f0f0] dark:bg-zinc-800/90 px-3 py-1.5 border-b border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 font-bold text-xs tracking-tight flex items-center justify-between">
          <span>→ Pay attention</span>
        </div>
        <div className="p-3 space-y-2 text-gray-700 dark:text-gray-300 text-[11px] leading-relaxed">
          <div className="flex items-start gap-1.5 text-blue-700 dark:text-sky-400 font-semibold">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>ECPC & ACPC 2026 Master Plan</span>
          </div>
          <p>
            All ICPC AAST Aswan trainees must verify their active Codeforces handle
            via the anti-impersonation wizard to unlock private sheets and attendance XP.
          </p>
          <div className="pt-1 border-t border-gray-100 dark:border-zinc-800 flex justify-between items-center text-[10px]">
            <span className="text-gray-400">Head Mentor Ziad</span>
            <button
              onClick={() => onNavigateTab?.("VERIFY_HANDLE")}
              className="text-blue-600 dark:text-sky-400 hover:underline font-bold cursor-pointer"
            >
              Verify Handle (+20 XP) »
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
       * 2. DAILY CHALLENGE QUICK CARD
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="bg-[#f0f0f0] dark:bg-zinc-800/90 px-3 py-1.5 border-b border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 font-bold text-xs tracking-tight flex items-center justify-between">
          <span>→ لغز اليوم (Daily Puzzle)</span>
          <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
        </div>
        <div className="p-3 space-y-2 text-[11px]">
          <div className="text-gray-800 dark:text-gray-200 font-semibold">
            Bug Hunt: Integer Overflow in Binary Search
          </div>
          <p className="text-gray-500 text-[10px]">
            Refreshed daily at 12:00 AM Cairo Time. Earn +15 XP on correct solve!
          </p>
          <button
            onClick={() => onNavigateTab?.("DAILY_PUZZLE")}
            className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold text-xs transition-colors cursor-pointer text-center"
          >
            Solve Today&apos;s Puzzle (+15 XP) »
          </button>
        </div>
      </div>

      {/* ========================================================
       * 3. FIND USER (.roundbox)
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="bg-[#f0f0f0] dark:bg-zinc-800/90 px-3 py-1.5 border-b border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 font-bold text-xs tracking-tight">
          <span>→ Find user</span>
        </div>
        <div className="p-3">
          <form onSubmit={handleSearchSubmit} className="flex gap-1.5 mb-2">
            <input
              type="text"
              placeholder="Handle..."
              value={handleQuery}
              onChange={(e) => setHandleQuery(e.target.value)}
              className="flex-1 text-xs px-2 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-gray-900 dark:text-gray-100 focus:outline-hidden focus:border-blue-600 font-mono"
            />
            <button
              type="submit"
              className="px-2.5 py-1 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-300 dark:border-zinc-700 rounded text-gray-800 dark:text-gray-200 font-bold text-xs cursor-pointer transition-colors"
            >
              Find
            </button>
          </form>

          {searchedUser && (
            <div className="p-2.5 mt-2 rounded bg-gray-50 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700/80 space-y-1.5">
              <div className="flex items-center gap-2">
                <div
                  className="w-8 h-8 rounded flex items-center justify-center font-bold font-mono text-white text-xs border border-gray-300 dark:border-zinc-700 shrink-0"
                  style={{ backgroundColor: getRankTier(searchedUser.rating).colorHex }}
                >
                  {searchedUser.handle.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="font-bold text-sm leading-none font-mono">
                    <span
                      style={{ color: getRankTier(searchedUser.rating).colorHex }}
                    >
                      {searchedUser.handle}
                    </span>
                  </div>
                  <div className="text-[10px] text-gray-500 font-medium">
                    {getRankTier(searchedUser.rating).title}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 pt-1 text-[11px] border-t border-gray-200 dark:border-zinc-700 font-mono">
                <div>
                  Rating:{" "}
                  <span className="font-bold" style={{ color: getRankTier(searchedUser.rating).colorHex }}>
                    {searchedUser.rating}
                  </span>
                </div>
                <div>
                  Max:{" "}
                  <span className="font-bold" style={{ color: getRankTier(searchedUser.maxRating).colorHex }}>
                    {searchedUser.maxRating}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================
       * 4. TOP RATED (AAST ASWAN) (.roundbox)
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="bg-[#f0f0f0] dark:bg-zinc-800/90 px-3 py-1.5 border-b border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 font-bold text-xs tracking-tight flex items-center justify-between">
          <span>→ Top rated (AAST Aswan)</span>
          <Trophy className="w-3.5 h-3.5 text-amber-500" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead>
              <tr className="bg-gray-100/70 dark:bg-zinc-800/40 text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-zinc-800">
                <th className="py-1 px-2.5 font-medium w-8">#</th>
                <th className="py-1 px-2 font-medium">User</th>
                <th className="py-1 px-2.5 font-medium text-right">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800/60 font-mono">
              {SAMPLE_TOP_USERS.slice(0, 7).map((u) => {
                const tier = getRankTier(u.rating);
                return (
                  <tr
                    key={u.handle}
                    className="hover:bg-blue-50/50 dark:hover:bg-zinc-800/50 transition-colors"
                  >
                    <td className="py-1.5 px-2.5 text-gray-400 font-sans text-[10px]">
                      {u.rank}
                    </td>
                    <td className="py-1.5 px-2 font-bold font-mono">
                      <span style={{ color: tier.colorHex }}>{u.handle}</span>
                    </td>
                    <td
                      className="py-1.5 px-2.5 text-right font-bold"
                      style={{ color: tier.colorHex }}
                    >
                      {u.rating}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="p-2 bg-gray-50 dark:bg-zinc-800/30 text-center border-t border-gray-200 dark:border-zinc-800">
          <button
            onClick={() => onNavigateTab?.("SCOREBOARD")}
            className="text-[11px] text-blue-600 dark:text-sky-400 font-bold hover:underline cursor-pointer"
          >
            View Master Plan Scoreboard »
          </button>
        </div>
      </div>

      {/* ========================================================
       * 5. RECENT ACTIONS (.roundbox)
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="bg-[#f0f0f0] dark:bg-zinc-800/90 px-3 py-1.5 border-b border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 font-bold text-xs tracking-tight">
          <span>→ Recent actions</span>
        </div>
        <div className="p-3 divide-y divide-gray-100 dark:divide-zinc-800/70 text-[11px] space-y-2">
          {SAMPLE_RECENT_ACTIONS.map((act) => {
            const tier = getRankTier(act.userRating);
            return (
              <div key={act.id} className="pt-2 first:pt-0 leading-tight">
                <div>
                  <span
                    className="font-bold font-mono"
                    style={{ color: tier.colorHex }}
                  >
                    {act.user}
                  </span>{" "}
                  <span className="text-gray-500">
                    {act.type === "SUBMISSION"
                      ? "submitted on"
                      : "posted"}
                  </span>{" "}
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {act.target}
                  </span>
                </div>
                {act.verdict && (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`font-bold text-[10px] font-mono ${
                        act.verdict === "Accepted"
                          ? "text-green-600 dark:text-green-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {act.verdict === "Accepted" ? "→ Accepted" : `→ ${act.verdict}`}
                    </span>
                    <span className="text-gray-400 text-[10px]">· {act.timeAgo}</span>
                  </div>
                )}
                {!act.verdict && (
                  <span className="text-gray-400 text-[10px]">{act.timeAgo}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================
       * 6. NEXT CONTEST COUNTDOWN
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden p-3 text-center space-y-2">
        <div className="text-[11px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center justify-center gap-1">
          <Clock className="w-3.5 h-3.5 text-blue-600" />
          <span>Before Next Round</span>
        </div>
        <div className="font-mono text-xl font-extrabold text-blue-600 dark:text-sky-400 tracking-tight">
          02d 04:12:45
        </div>
        <div className="text-[10px] text-gray-500">
          ICPC AAST Aswan Qualification Round #1 (Div. 2 + Div. 3)
        </div>
        <button
          onClick={() => onNavigateTab?.("CONTESTS")}
          className="w-full py-1.5 px-3 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors cursor-pointer"
        >
          Register for Contest »
        </button>
      </div>
    </aside>
  );
}

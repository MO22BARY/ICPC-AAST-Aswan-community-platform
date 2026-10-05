// src/components/codeforces/CodeforcesSidebar.tsx
"use client";

import React from "react";
import { useSession } from "next-auth/react";
import { INITIAL_MASTER_TRAINEES } from "@/lib/master-plan-data";
import { NavTab } from "./CodeforcesNavbar";
import { Trophy, AlertCircle, Clock, Zap, MapPin } from "lucide-react";

interface CodeforcesSidebarProps {
  onSelectUser?: (handle: string) => void;
  onNavigateTab?: (tab: NavTab) => void;
}

export function CodeforcesSidebar({
  onNavigateTab,
}: CodeforcesSidebarProps) {
  const { data: session } = useSession();
  // Sort trainees strictly by XP descending (NO CF rating)
  const topTrainees = [...INITIAL_MASTER_TRAINEES]
    .sort((a, b) => b.totalXp - a.totalXp)
    .slice(0, 5);

  return (
    <aside className="w-full space-y-4 font-sans text-xs">
      {/* ========================================================
       * 1. TOP COMMUNITY TRAINEES (STRICTLY BY XP)
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="bg-[#f0f0f0] dark:bg-zinc-800/90 px-3 py-2 border-b border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 font-bold text-xs tracking-tight flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span>Top Trainees (XP Ranked)</span>
          </span>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono font-semibold">
            XP
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-100/70 dark:bg-zinc-800/40 text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-zinc-800 text-[11px]">
                <th className="py-1.5 px-3 font-medium w-8 text-center font-mono">#</th>
                <th className="py-1.5 px-2 font-medium">Trainee</th>
                <th className="py-1.5 px-3 font-medium text-right font-mono">Total XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800/60 font-mono">
              {topTrainees.map((trainee, idx) => {
                const rank = idx + 1;
                return (
                  <tr
                    key={trainee.id}
                    className="hover:bg-amber-50/40 dark:hover:bg-zinc-800/50 transition-colors"
                  >
                    <td className="py-2 px-3 text-center">
                      {rank <= 3 ? (
                        <span
                          className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold ${
                            rank === 1
                              ? "bg-amber-400 text-amber-950"
                              : rank === 2
                              ? "bg-slate-300 text-slate-800"
                              : "bg-amber-800 text-white"
                          }`}
                        >
                          {rank}
                        </span>
                      ) : (
                        <span className="text-gray-400 text-[11px]">{rank}</span>
                      )}
                    </td>
                    <td className="py-2 px-2">
                      <div className="font-bold text-xs truncate text-gray-900 dark:text-gray-100">
                        {trainee.name}
                      </div>
                      <div className="text-[10px] text-sky-600 dark:text-sky-400 truncate">
                        @{trainee.cfHandle}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                        <Zap className="w-3 h-3 fill-amber-500 text-amber-500" />
                        <span>{trainee.totalXp.toLocaleString()}</span>
                      </span>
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
            View Full Scoreboard »
          </button>
        </div>
      </div>

      {/* ========================================================
       * 2. COMMUNITY TRAINING ROOMS
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="bg-[#f0f0f0] dark:bg-zinc-800/90 px-3 py-2 border-b border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 font-bold text-xs tracking-tight flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-blue-600" />
            <span>Training Labs</span>
          </span>
          <span className="text-[10px] text-gray-500 font-mono">3 Labs</span>
        </div>
        <div className="p-3 space-y-2.5 text-[11px]">
          <div className="p-2 rounded bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40">
            <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
              <span>Beginners (Level 0)</span>
              <span className="font-mono text-[10px]">Room 101</span>
            </div>
            <div className="text-[10px] text-gray-500 mt-0.5">Sun & Tue 4:00 PM</div>
          </div>

          <div className="p-2 rounded bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40">
            <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center justify-between">
              <span>Accelerated (Level 0.5)</span>
              <span className="font-mono text-[10px]">Room 102</span>
            </div>
            <div className="text-[10px] text-gray-500 mt-0.5">Mon & Wed 4:00 PM</div>
          </div>

          <div className="p-2 rounded bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200/60 dark:border-sky-900/40">
            <div className="font-bold text-sky-800 dark:text-sky-300 flex items-center justify-between">
              <span>Intermediate (Level 1)</span>
              <span className="font-mono text-[10px]">Room 201</span>
            </div>
            <div className="text-[10px] text-gray-500 mt-0.5">Sun & Thu 5:30 PM</div>
          </div>

          <button
            onClick={() => onNavigateTab?.("ATTENDANCE")}
            className="w-full py-1.5 px-3 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors cursor-pointer text-center"
          >
            Take Attendance »
          </button>
        </div>
      </div>

      {/* ========================================================
       * 3. COMMUNITY NOTICE
       * ======================================================== */}
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
        <div className="bg-[#f0f0f0] dark:bg-zinc-800/90 px-3 py-2 border-b border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 font-bold text-xs tracking-tight flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 text-blue-600" />
          <span>Notice</span>
        </div>
        <div className="p-3 text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed space-y-1.5">
          <p>
            Welcome to the ICPC AAST Aswan community! Submit weekly sheets on Codeforces to earn XP and qualify for official contest teams.
          </p>
          <div className="pt-1.5 border-t border-gray-100 dark:border-zinc-800 text-[10px] text-gray-400">
            ICPC AAST Aswan Training Team
          </div>
        </div>
      </div>
    </aside>
  );
}

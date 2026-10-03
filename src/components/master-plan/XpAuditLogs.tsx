// src/components/master-plan/XpAuditLogs.tsx
"use client";

import React, { useState } from "react";
import { MasterXpTransaction } from "@/lib/master-plan-data";
import {
  History,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
} from "lucide-react";

interface XpAuditLogsProps {
  transactions: MasterXpTransaction[];
}

export function XpAuditLogs({ transactions }: XpAuditLogsProps) {
  const [filterType, setFilterType] = useState<string>("all");
  const [search, setSearch] = useState("");

  const filteredTransactions = transactions.filter((tx) => {
    if (filterType !== "all" && !tx.type.includes(filterType)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        tx.traineeName.toLowerCase().includes(q) ||
        tx.traineeHandle.toLowerCase().includes(q) ||
        tx.reason.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4 font-sans">
      <div className="rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 shadow-xs space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-zinc-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-blue-600" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                سجل تتبع النقاط — XP Audit Trail & Transparent Ledger
              </h3>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Full immutable record of every XP grant, penalty deduction, and attendance transaction across all trainees.
            </p>
          </div>

          <div className="text-[11px] font-mono text-gray-500">
            Total Logged: <strong>{transactions.length}</strong> events
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              placeholder="Search by trainee, handle, or reason..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-7 pr-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-gray-800 dark:text-gray-100 focus:outline-hidden focus:border-blue-600 font-mono"
            />
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-2 pointer-events-none" />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[11px] text-gray-500">Type:</span>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-medium"
            >
              <option value="all">All Events</option>
              <option value="ATTENDANCE">Attendance Events</option>
              <option value="SHEET">Sheet Solves</option>
              <option value="CONTEST">Contests & Podiums</option>
              <option value="DAILY_PUZZLE">Daily Puzzles</option>
              <option value="HANDLE_VERIFIED">Handle Verifications</option>
            </select>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="rounded border border-gray-200 dark:border-zinc-800 overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#f0f0f0] dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border-b border-gray-300 dark:border-zinc-700 font-bold">
                <th className="py-2.5 px-3 w-32 font-mono">Date / Time</th>
                <th className="py-2.5 px-3 w-44">Trainee</th>
                <th className="py-2.5 px-3">Transaction Reason</th>
                <th className="py-2.5 px-3 w-36 text-center">Category</th>
                <th className="py-2.5 px-3 w-24 text-right font-mono font-bold">XP Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800/80">
              {filteredTransactions.map((tx) => {
                const isPositive = tx.amount >= 0;
                return (
                  <tr key={tx.id} className="hover:bg-blue-50/40 dark:hover:bg-zinc-800/40">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-gray-500" suppressHydrationWarning>
                      {new Date(tx.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "UTC",
                      })} UTC
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-bold font-mono text-gray-900 dark:text-gray-100">
                        {tx.traineeHandle}
                      </div>
                      <div className="text-[10px] text-gray-400">
                        {tx.traineeName}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-gray-800 dark:text-gray-200">
                      {tx.reason}
                    </td>

                    <td className="py-2.5 px-3 text-center">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-zinc-700">
                        {tx.type}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-bold">
                      <span
                        className={
                          isPositive
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }
                      >
                        {isPositive ? `+${tx.amount}` : tx.amount} XP
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// src/components/dashboard/LiveSubmissionsTicker.tsx (container: polls /api/submissions)
"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle2, Clock, Terminal, Trophy, Flame } from "lucide-react";
import { BorderBeam } from "@/components/ui/border-beam";

interface LiveSubmission {
  id: string;
  handle: string;
  problem: string;
  title: string;
  rating: number;
  timeMs: number;
  memoryKb: number;
  language: string;
  timestamp: string;
  squad: string;
}

export function LiveSubmissionsTicker() {
  const [submissions, setSubmissions] = useState<LiveSubmission[]>([]);
  const [activeTab, setActiveTab] = useState<"live" | "squads">("live");

  useEffect(() => {
    const load = () => fetch("/api/submissions")
      .then((response) => response.json())
      .then((data) => setSubmissions(Array.isArray(data.submissions) ? data.submissions : []))
      .catch((error) => console.error("Failed to load live submissions:", error));
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative rounded-3xl border border-slate-800 bg-slate-950/80 backdrop-blur-xl p-5 sm:p-6 shadow-2xl overflow-hidden">
      <BorderBeam size={200} duration={14} colorFrom="#0ea5e9" colorTo="#14b8a6" />

      {/* Terminal header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <div className="h-3 w-3 rounded-full bg-red-500/80" />
            <div className="h-3 w-3 rounded-full bg-amber-500/80" />
            <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
          </div>
          <div className="flex items-center gap-2 pl-2 text-xs font-mono text-slate-400">
            <Terminal className="h-3.5 w-3.5 text-sky-400" />
            <span>aswan-cf-telemetry.sock</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider font-semibold">
            Live Community Stream
          </span>
        </div>
      </div>

      {/* Submission Rows */}
      <div className="mt-4 space-y-2.5 font-mono text-xs">
        {submissions.map((sub, idx) => (
          <div
            key={sub.id}
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border transition-[color,background-color,border-color,box-shadow,transform] ${
              idx === 0
                ? "bg-slate-900/90 border-sky-500/40 text-slate-100 shadow-md shadow-sky-500/10"
                : "bg-slate-900/40 border-slate-800/60 text-slate-300 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center h-6 w-6 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shrink-0">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </div>
              <div className="truncate">
                <span className="font-semibold text-white mr-2">@{sub.handle}</span>
                <span className="text-slate-500 text-[11px]">in {sub.squad}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px]">
              <span className="px-2 py-0.5 rounded-md bg-sky-950/70 border border-sky-800/60 text-sky-300 font-bold">
                {sub.problem}
              </span>
              <span className="text-slate-400 hidden md:inline truncate max-w-[130px]">
                {sub.title}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-amber-950/50 border border-amber-800/40 text-amber-300 text-[10px]">
                ★ {sub.rating}
              </span>
              <span className="text-emerald-400 font-bold">AC</span>
              <span className="text-slate-500 text-[10px] flex items-center gap-1">
                <Clock className="h-2.5 w-2.5" />
                {new Date(sub.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          </div>
        ))}
        {submissions.length === 0 && (
          <p className="py-8 text-center text-slate-500">No accepted submissions have been synchronized yet.</p>
        )}
      </div>

      {/* Footer info bar */}
      <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500 font-mono">
        <div className="flex items-center gap-2">
          <Flame className="h-3.5 w-3.5 text-amber-500" />
          <span>Synchronized with official Codeforces API</span>
        </div>
        <div className="hidden sm:block">
          {submissions.length > 0 ? `${submissions.length}+ synchronized solves` : "No synchronized solves yet"}
        </div>
      </div>
    </div>
  );
}

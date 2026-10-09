// src/components/codeforces/CodeforcesFooter.tsx
"use client";

import React from "react";
import Link from "next/link";
import { AswanEmblem } from "@/components/common/AswanEmblem";

export function CodeforcesFooter() {
  return (
    <footer className="w-full bg-[#fdfdfd] dark:bg-[#18181b] border-t border-gray-300 dark:border-zinc-800 py-6 mt-12 text-xs text-gray-500 dark:text-gray-400 font-sans transition-colors duration-300 ease-in-out">
      <div className="max-w-[1240px] mx-auto px-4 flex flex-col items-center justify-center space-y-3 text-center">
        {/* Official Community Logo (221.png Emblem) & Motto */}
        <Link
          href="/"
          className="inline-flex items-center gap-3 group select-none hover:-translate-y-0.5 transition-transform duration-200"
        >
          <div className="relative shrink-0 rounded-lg overflow-hidden bg-black border border-amber-500/40 shadow-xs flex items-center justify-center transition-transform group-hover:scale-105">
            <AswanEmblem size={48} />
          </div>

          <div className="flex flex-col text-left justify-center leading-none">
            <span className="font-mono font-black tracking-tight text-base sm:text-lg text-[#0038e0] dark:text-[#38bdf8] uppercase">
              ICPC AAST ASWAN COMMUNITY
            </span>
            <span className="font-mono font-bold text-[10px] sm:text-[11px] text-[#dc2626] dark:text-[#f87171] mt-0.5 tracking-tight">
              Don&apos;t stop trying. Sometimes you will reach.
            </span>
          </div>
        </Link>

        {/* Community Info (Replaced deleted Codeforces copyright text) */}
        <div className="text-[11px] space-y-1">
          <div className="text-gray-600 dark:text-gray-400 font-mono">
            &copy; 2026 ICPC AASTMT Aswan Community &bull; Official Competitive Programming Platform
          </div>
          <div className="text-gray-400 text-[10px] font-mono">
            Server time: UTC+2 (Cairo Time) &bull; Supported by AASTMT Aswan Campus &amp; Upper Egypt ICPC Hub
          </div>
        </div>

        {/* Footer Navigation Links */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px]">
          <Link href="/" className="text-blue-600 dark:text-sky-400 hover:underline">
            Home
          </Link>
          <span>·</span>
          <Link href="/scoreboard" className="text-blue-600 dark:text-sky-400 hover:underline">
            Standings
          </Link>
          <span>·</span>
          <Link href="/register" className="text-blue-600 dark:text-sky-400 hover:underline">
            Register
          </Link>
          <span>·</span>
          <a
            href="https://codeforces.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-sky-400 hover:underline"
          >
            Official Codeforces ↗
          </a>
          <span>·</span>
          <a
            href="https://icpc.global"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-sky-400 hover:underline"
          >
            ICPC Global ↗
          </a>
        </div>
      </div>
    </footer>
  );
}

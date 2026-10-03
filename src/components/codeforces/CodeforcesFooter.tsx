// src/components/codeforces/CodeforcesFooter.tsx
import React from "react";
import Link from "next/link";
import { CodeforcesBarsLogo } from "./CodeforcesBarsLogo";

export function CodeforcesFooter() {
  return (
    <footer className="w-full bg-[#fdfdfd] dark:bg-[#18181b] border-t border-gray-300 dark:border-zinc-800 py-6 mt-12 text-xs text-gray-500 dark:text-gray-400 font-sans transition-colors">
      <div className="max-w-[1240px] mx-auto px-4 flex flex-col items-center justify-center space-y-2 text-center">
        <div className="flex items-center gap-2">
          <CodeforcesBarsLogo size="sm" showSubtitle={false} />
        </div>

        <div className="text-[11px] space-y-1">
          <div>
            <span className="font-semibold text-gray-700 dark:text-gray-300">Codeforces</span> (c) Copyright 2010-2026 Mike Mirzayanov
          </div>
          <div>
            The only programming contests Web 2.0 platform • <span className="font-semibold text-blue-600 dark:text-sky-400">ICPC AASTMT Aswan Community Platform</span>
          </div>
          <div className="text-gray-400 text-[10px]">
            Server time: UTC+2 (Cairo Time) • Supported by AASTMT Aswan Campus & Upper Egypt ICPC Hub
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-[11px]">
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

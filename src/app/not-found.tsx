// src/app/not-found.tsx
"use client";

import Link from "next/link";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import { CodeforcesBarsLogo } from "@/components/codeforces/CodeforcesBarsLogo";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";

export default function NotFound() {
  const { theme } = useCFTheme();

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ease-in-out ${
        theme === "classic" ? "bg-[#f5f5f5] text-[#222222]" : "bg-[#0d0e12] text-zinc-100"
      }`}
    >
      {/* Codeforces-style header strip */}
      <header className="w-full bg-[#fdfdfd] dark:bg-[#18181b] border-b border-[#d4d4d8] dark:border-[#27272a] shadow-xs transition-colors duration-300 ease-in-out">
        <div className="max-w-[1240px] mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <CodeforcesBarsLogo />
          <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
            ICPC AAST Aswan
          </span>
        </div>
      </header>

      {/* 404 roundbox, same pattern as the first page widgets */}
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-3 sm:px-4 py-4 sm:py-6 flex items-center justify-center">
        <div className="w-full max-w-xl rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden">
          <div className="bg-[#f0f0f0] dark:bg-zinc-800/90 px-4 py-2 border-b border-gray-300 dark:border-zinc-700 flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-sm text-gray-900 dark:text-gray-100">
              → 404: Page not found
            </span>
            <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">Error</span>
          </div>
          <div className="p-6 text-center space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              The page you are looking for does not exist or has been moved. Head back to the
              community home to continue training.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold transition-colors"
            >
              Return Home »
            </Link>
          </div>
        </div>
      </main>

      <CodeforcesFooter />
    </div>
  );
}

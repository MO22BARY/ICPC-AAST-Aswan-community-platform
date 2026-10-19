// src/components/layout/cf-auth-shell.tsx
"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeforcesBarsLogo } from "@/components/codeforces/CodeforcesBarsLogo";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";
import { useCFTheme } from "@/context/CodeforcesThemeContext";

export type CfAuthTab = "HOME" | "SCOREBOARD" | "ENTER" | "REGISTRATION";

export interface CfAuthShellProps {
  activeTab?: CfAuthTab;
  account?: "login" | "register";
  serverTime?: string;
  children: ReactNode;
  mainClassName?: string;
}

const TABS: { label: CfAuthTab; href: string }[] = [
  { label: "HOME", href: "/" },
  { label: "SCOREBOARD", href: "/scoreboard" },
  { label: "ENTER", href: "/login" },
  { label: "REGISTRATION", href: "/register" },
];

export function CfAuthShell({
  activeTab,
  account = "login",
  serverTime,
  children,
  mainClassName,
}: CfAuthShellProps) {
  const { theme, toggleTheme } = useCFTheme();

  return (
    <div
      className={`flex min-h-screen flex-col font-sans transition-colors duration-300 ease-in-out ${
        theme === "classic" ? "bg-[#f5f5f5] text-[#222222]" : "bg-[#0d0e12] text-zinc-100"
      }`}
    >
      <header className="w-full border-b border-gray-300 bg-[#fdfdfd] shadow-xs transition-colors duration-300 ease-in-out dark:border-zinc-800 dark:bg-[#18181b]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <CodeforcesBarsLogo />

          <div className="flex items-center gap-3 font-sans text-xs sm:gap-4">
            {serverTime !== undefined && (
              <div className="hidden items-center gap-1 font-mono text-[11px] text-gray-500 lg:flex">
                <span>Server time:</span>
                <span className="font-semibold text-gray-700 dark:text-gray-300">
                  {serverTime || "12:00:00 UTC+3"}
                </span>
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              title="Toggle theme"
              className="h-auto gap-1 rounded border-gray-300 bg-white px-2 py-1 font-medium text-gray-700 hover:border-blue-500 hover:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-800"
            >
              {theme === "classic" ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-blue-600" />
                  Dark Mode
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                  Classic CF
                </>
              )}
            </Button>

            <div className="flex items-center gap-1.5 border-l border-gray-300 pl-3 dark:border-zinc-700">
              {account === "login" ? (
                <>
                  <span className="font-bold text-gray-900 dark:text-gray-100">Enter</span>
                  <span className="text-gray-400">|</span>
                  <Link
                    href="/register"
                    className="font-medium text-[#0000ee] hover:underline dark:text-[#38bdf8]"
                  >
                    Register
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="font-medium text-[#0000ee] hover:underline dark:text-[#38bdf8]"
                  >
                    Enter
                  </Link>
                  <span className="text-gray-400">|</span>
                  <span className="font-bold text-gray-900 dark:text-gray-100">Register</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-[#d4d4d8] bg-[#f0f0f0] transition-colors duration-300 ease-in-out dark:border-[#27272a] dark:bg-[#1f1f23]">
          <div className="mx-auto flex max-w-[1240px] items-center gap-4 px-4 py-1 text-xs font-bold text-gray-700 dark:text-gray-300">
            {TABS.map((tab) =>
              tab.label === activeTab ? (
                <span
                  key={tab.label}
                  className="border-b-2 border-blue-600 py-1 font-extrabold text-blue-700 dark:text-sky-400"
                >
                  {tab.label}
                </span>
              ) : (
                <Link key={tab.label} href={tab.href} className="hover:text-blue-600">
                  {tab.label}
                </Link>
              )
            )}
          </div>
        </div>
      </header>

      <main className={`mx-auto w-full max-w-[1240px] flex-1 px-4 py-8 ${mainClassName ?? ""}`}>
        {children}
      </main>

      <CodeforcesFooter />
    </div>
  );
}

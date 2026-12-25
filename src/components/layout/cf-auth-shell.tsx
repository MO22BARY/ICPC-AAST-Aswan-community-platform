// src/components/layout/cf-auth-shell.tsx
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeforcesBarsLogo } from "@/components/codeforces/CodeforcesBarsLogo";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";
import { ThemeToggle } from "@/components/codeforces/ThemeToggle";
import { isWinterTheme, useCFTheme } from "@/context/CodeforcesThemeContext";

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
  const [navOpen, setNavOpen] = useState(false);
  const { theme } = useCFTheme();
  const isWinter = isWinterTheme(theme);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground transition-colors duration-300 ease-in-out">
      <header className="relative z-40 w-full border-b border-gray-300 bg-gray-50 transition-colors duration-300 ease-in-out dark:border-zinc-800 dark:bg-zinc-900">
        {/* Phone strip: the same compact handles the app navbar parks at the top. */}
        <div className="mx-auto flex max-w-[1240px] items-center justify-between border-b border-gray-300 bg-gray-100 px-1.5 py-1 transition-colors duration-300 ease-in-out dark:border-zinc-800 dark:bg-zinc-800 lg:hidden">
          <Button
            onClick={() => setNavOpen((v) => !v)}
            variant="ghost"
            size="icon"
            aria-label="Open navigation"
            aria-expanded={navOpen}
            className="h-auto w-auto cursor-pointer rounded p-2 text-gray-700 hover:bg-gray-200/70 dark:text-gray-200 dark:hover:bg-zinc-700/60"
          >
            <Menu className="h-5 w-5 text-sky-600 dark:text-sky-400" />
          </Button>

          <ThemeToggle
            variant="ghost"
            size="icon"
            className="rounded-full border border-gray-300 bg-white hover:border-sky-500 dark:border-zinc-700 dark:bg-zinc-800"
          />
        </div>

        {navOpen && (
          <nav
            aria-label="Site navigation"
            className="space-y-0.5 border-b border-gray-300 bg-gray-100 px-2 py-1.5 dark:border-zinc-800 dark:bg-zinc-800 lg:hidden"
          >
            {TABS.map((tab) =>
              tab.label === activeTab ? (
                <span
                  key={tab.label}
                  className="block border-l-2 border-sky-600 bg-white px-3 py-2.5 text-xs font-bold text-sky-700 dark:border-sky-400 dark:bg-zinc-900 dark:text-sky-400"
                >
                  {tab.label}
                </span>
              ) : (
                <Link
                  key={tab.label}
                  href={tab.href}
                  onClick={() => setNavOpen(false)}
                  className="cf-nav-tab block border-l-2 border-transparent px-3 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-200/60 hover:text-sky-600 dark:text-gray-300 dark:hover:bg-zinc-800/60 dark:hover:text-sky-300"
                >
                  {tab.label}
                </Link>
              )
            )}
          </nav>
        )}

        <div className="relative mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          {isWinter && (
            <svg
              aria-hidden="true"
              viewBox="0 0 220 44"
              className="pointer-events-none absolute bottom-0 left-1/2 hidden h-10 w-52 -translate-x-1/2 opacity-85 lg:block"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M10 44C42 40 74 22 110 4C146 22 178 40 210 44H10Z"
                fill={theme === "arctic" ? "#1e4b6e" : "#7f9fb1"}
                fillOpacity={theme === "arctic" ? "0.55" : "0.45"}
                stroke={theme === "arctic" ? "#38bdf8" : "#5c7e92"}
                strokeWidth="1"
              />
              <path
                d="M110 4L92 17L101 15L107 20L114 15L121 19L128 16L110 4Z"
                fill={theme === "arctic" ? "#cffafe" : "#fdfbf6"}
              />
            </svg>
          )}
          <CodeforcesBarsLogo />

          <div className="flex items-center gap-2 font-sans text-xs sm:gap-2.5 lg:ml-auto">
            {serverTime !== undefined && (
              <div className="winter-pill hidden items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 font-mono text-[11px] text-gray-500 lg:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>Server time:</span>
                <span className="font-semibold text-gray-700 dark:text-gray-300">
                  {serverTime || "—"}
                </span>
              </div>
            )}

            <ThemeToggle
              variant="outline"
              size="sm"
              className="winter-pill hidden rounded-full border-gray-300 bg-white p-1.5 font-medium text-gray-700 hover:border-sky-500 hover:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-800 lg:inline-flex"
            />

            <div className="winter-pill flex items-center gap-1.5 rounded-full border border-gray-200/80 bg-white/70 px-3 py-1 dark:border-zinc-700/80 dark:bg-zinc-800/70">
              {account === "login" ? (
                <>
                  <span className="font-bold text-gray-900 dark:text-gray-100">Enter</span>
                  <span className="text-gray-500 dark:text-gray-400">|</span>
                  <Link
                    href="/register"
                    className="inline-flex items-center font-medium text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Register
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex items-center font-medium text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Enter
                  </Link>
                  <span className="text-gray-500 dark:text-gray-400">|</span>
                  <span className="font-bold text-gray-900 dark:text-gray-100">Register</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="hidden border-t border-gray-300 bg-gray-100 transition-colors duration-300 ease-in-out dark:border-zinc-800 dark:bg-zinc-800 lg:block">
          <div className="mx-auto flex max-w-[1240px] items-center gap-4 px-4 py-1 text-xs font-bold text-gray-700 dark:text-gray-300">
            {TABS.map((tab) =>
              tab.label === activeTab ? (
                <span
                  key={tab.label}
                  className="border-b-2 border-sky-600 py-1 font-extrabold text-sky-700 dark:text-sky-400"
                >
                  {tab.label}
                </span>
              ) : (
                <Link key={tab.label} href={tab.href} className="cf-nav-tab hover:text-sky-600">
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

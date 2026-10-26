// src/components/layout/cf-auth-shell.tsx
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Menu, Moon, Sun } from "lucide-react";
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
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground transition-colors duration-300 ease-in-out">
      <header className="w-full border-b border-gray-300 bg-gray-50 transition-colors duration-300 ease-in-out dark:border-zinc-800 dark:bg-zinc-900">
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

          <Button
            onClick={toggleTheme}
            variant="ghost"
            size="icon"
            title="Toggle theme"
            aria-label="Toggle theme"
            className="h-auto w-auto cursor-pointer rounded border border-gray-300 bg-white p-1.5 text-gray-700 hover:border-sky-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200"
          >
            {theme === "classic" ? (
              <Moon className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
            )}
          </Button>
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

        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <CodeforcesBarsLogo />

          <div className="ml-auto flex items-center gap-3 font-sans text-xs sm:gap-4">
            {serverTime !== undefined && (
              <div className="hidden items-center gap-1 font-mono text-[11px] text-gray-500 lg:flex">
                <span>Server time:</span>
                <span className="font-semibold text-gray-700 dark:text-gray-300">
                  {serverTime || "—"}
                </span>
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              title="Toggle theme"
              className="hidden h-auto gap-1 rounded border-gray-300 bg-white px-2 py-1 font-medium text-gray-700 hover:border-sky-500 hover:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-800 lg:inline-flex"
            >
              {theme === "classic" ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-sky-600" />
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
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
                    className="inline-flex items-center py-2.5 font-medium text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Register
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex items-center py-2.5 font-medium text-sky-700 hover:underline dark:text-sky-400"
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

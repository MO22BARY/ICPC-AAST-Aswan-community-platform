// src/components/codeforces/CodeforcesNavbar.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import { CodeforcesBarsLogo } from "./CodeforcesBarsLogo";
import { Search, Sun, Moon, Globe, LogIn, UserPlus, LogOut, LayoutDashboard } from "lucide-react";

export type NavTab =
  | "HOME"
  | "ATTENDANCE"
  | "SCOREBOARD"
  | "COMMUNITY_SETTINGS"
  | "MY_DASHBOARD"
  | "DAILY_PUZZLE"
  | "SETTINGS"
  | "VERIFY_HANDLE";

interface CodeforcesNavbarProps {
  activeTab: NavTab;
  onTabChange?: (tab: NavTab) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export function CodeforcesNavbar({
  activeTab,
  onTabChange,
  searchQuery = "",
  onSearchChange,
}: CodeforcesNavbarProps) {
  const { data: session } = useSession();
  const { theme, toggleTheme } = useCFTheme();
  const [serverTime, setServerTime] = useState("");

  const getTabHref = (id: NavTab): string => {
    switch (id) {
      case "HOME":
        return "/";
      case "SCOREBOARD":
        return "/?tab=scoreboard";
      case "COMMUNITY_SETTINGS":
        return "/admin";
      case "MY_DASHBOARD":
        return "/trainee";
      case "ATTENDANCE":
        return "/?tab=attendance";
      case "DAILY_PUZZLE":
        return "/?tab=daily_puzzle";
      case "SETTINGS":
        return "/settings";
      default:
        return "/";
    }
  };

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setServerTime(
        now.toISOString().substring(11, 19) + " UTC"
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // When not logged in, users can ONLY see HOME and SCOREBOARD
  const navTabs: { id: NavTab; label: string; href?: string }[] = session?.user
    ? session.user.role === "ADMIN"
      ? [
          { id: "HOME", label: "HOME" },
          { id: "SCOREBOARD", label: "SCOREBOARD" },
          { id: "COMMUNITY_SETTINGS", label: "COMMUNITY SETTINGS", href: "/admin" },
          { id: "ATTENDANCE", label: "ATTENDANCE" },
          { id: "SETTINGS", label: "SETTINGS", href: "/settings" },
        ]
      : [
          { id: "HOME", label: "HOME" },
          { id: "SCOREBOARD", label: "SCOREBOARD" },
          { id: "MY_DASHBOARD", label: "MY DASHBOARD", href: "/trainee" },
          { id: "DAILY_PUZZLE", label: "DAILY PUZZLE" },
          { id: "SETTINGS", label: "SETTINGS", href: "/settings" },
        ]
    : [
        { id: "HOME", label: "HOME" },
        { id: "SCOREBOARD", label: "SCOREBOARD" },
      ];

  return (
    <header className="w-full bg-[#fdfdfd] dark:bg-[#18181b] border-b border-[#d4d4d8] dark:border-[#27272a] shadow-xs transition-colors duration-300 ease-in-out">
      {/* Upper Utility Bar */}
      <div className="max-w-[1240px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Codeforces 3-Bar Brand Logo */}
        <div className="flex items-center gap-4">
          <CodeforcesBarsLogo />
        </div>

        {/* Right: Controls (Language flags, Theme toggle, Search, Enter | Register) */}
        <div className="flex items-center gap-3 sm:gap-4 text-xs font-sans">
          {/* Server Time Display (Authentic CF style) */}
          <div className="hidden lg:flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400 font-mono">
            <span>Server time:</span>
            <span className="font-semibold text-gray-700 dark:text-gray-300">{serverTime || "12:00:00 UTC"}</span>
          </div>

          {/* Live Real-time Database Sync Badge */}
          <div
            className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
            title="Real-time synchronized with Firestore live database"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-semibold">Live DB Sync</span>
          </div>

          {/* Theme switcher */}
          <button
            onClick={toggleTheme}
            className="flex items-center gap-1 px-2 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-200 hover:border-blue-500 transition-colors cursor-pointer"
            title="Toggle between Classic Light & Dark Edition"
          >
            {theme === "classic" ? (
              <>
                <Moon className="w-3.5 h-3.5 text-blue-600" />
                <span className="font-medium">Dark Mode</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                <span className="font-medium">Classic CF</span>
              </>
            )}
          </button>

          {/* Language Flag Icons (CF signature) */}
          <div className="hidden sm:flex items-center gap-1.5 text-base cursor-pointer" title="Switch Language">
            <span title="English" className="opacity-90 hover:opacity-100 transition-opacity">🇬🇧</span>
            <span title="Arabic (AAST Aswan)" className="opacity-90 hover:opacity-100 transition-opacity">🇪🇬</span>
          </div>

          {/* Top Search Input */}
          <div className="relative w-32 sm:w-44">
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              className="w-full text-xs pl-7 pr-2 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-800 dark:text-gray-100 placeholder-gray-400 focus:outline-hidden focus:border-blue-600 dark:focus:border-blue-400"
            />
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-1.5 pointer-events-none" />
          </div>

          {/* Auth links: Enter | Register */}
          <div className="flex items-center gap-2 border-l border-gray-300 dark:border-zinc-700 pl-3">
            {session?.user ? (
              <div className="flex items-center gap-2.5">
                <Link
                  href={
                    session.user.role === "ADMIN"
                      ? "/admin"
                      : "/trainee"
                  }
                  className="font-bold text-[#0000ee] dark:text-[#38bdf8] hover:underline flex items-center gap-1"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>{session.user.name ?? "My Dashboard"}</span>
                </Link>
                <span className="text-gray-400">|</span>
                <button
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="text-gray-600 dark:text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                  title="Sign out"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/login"
                  className="font-medium text-[#0000ee] dark:text-[#38bdf8] hover:underline"
                >
                  Enter
                </Link>
                <span className="text-gray-400">|</span>
                <Link
                  href="/register"
                  className="font-medium text-[#0000ee] dark:text-[#38bdf8] hover:underline"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Iconic Codeforces Tab Navigation Menu */}
      <div className="bg-[#f0f0f0] dark:bg-[#1f1f23] border-t border-[#d4d4d8] dark:border-[#27272a] transition-colors duration-300 ease-in-out">
        <div className="max-w-[1240px] mx-auto px-4">
          <nav className="flex items-center overflow-x-auto no-scrollbar py-0.5">
            {navTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              const canHandleInPage = Boolean(
                onTabChange &&
                  (tab.id === "HOME" ||
                    tab.id === "SCOREBOARD" ||
                    tab.id === "ATTENDANCE" ||
                    tab.id === "DAILY_PUZZLE")
              );

              if (canHandleInPage) {
                return (
                  <button
                    key={tab.id}
                    onClick={() => onTabChange?.(tab.id)}
                    className={`px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-bold tracking-tight whitespace-nowrap border-b-2 transition-all cursor-pointer ${
                      isActive
                        ? "border-blue-600 text-blue-700 dark:text-sky-400 dark:border-sky-400 bg-white dark:bg-zinc-900 shadow-xs"
                        : "border-transparent text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-sky-300 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              }

              return (
                <Link
                  key={tab.id}
                  href={tab.href || getTabHref(tab.id)}
                  className={`px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-bold tracking-tight whitespace-nowrap border-b-2 transition-all cursor-pointer ${
                    isActive
                      ? "border-blue-600 text-blue-700 dark:text-sky-400 dark:border-sky-400 bg-white dark:bg-zinc-900 shadow-xs"
                      : "border-transparent text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-sky-300 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}

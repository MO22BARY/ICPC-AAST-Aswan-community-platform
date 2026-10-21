// src/components/codeforces/CodeforcesNavbar.tsx
"use client";

import React from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import { CodeforcesBarsLogo } from "./CodeforcesBarsLogo";
import { Sun, Moon, Globe, LogIn, UserPlus, LogOut, LayoutDashboard } from "lucide-react";
import { SearchInput } from "@/components/forms/search-input";
import { useServerClock } from "@/hooks/use-server-clock";
import { Button } from "@/components/ui/button";
import { canTakeAttendance } from "@/lib/roles";
import { type NavTab } from "@/types";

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
  const serverTime = useServerClock();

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
        return "/admin/attendance";
      case "DAILY_PUZZLE":
        return "/?tab=daily_puzzle";
      case "SETTINGS":
        return "/settings";
      default:
        return "/";
    }
  };

  // When not logged in, users can ONLY see HOME and SCOREBOARD
  const role = session?.user?.role;
  const isStaff = canTakeAttendance(role);
  const navTabs: { id: NavTab; label: string; href?: string }[] = !session?.user
    ? [
        { id: "HOME", label: "HOME" },
        { id: "SCOREBOARD", label: "SCOREBOARD" },
      ]
    : isStaff
      ? [
          { id: "HOME", label: "HOME" },
          { id: "SCOREBOARD", label: "SCOREBOARD" },
          ...(role === "ADMIN"
            ? [{ id: "COMMUNITY_SETTINGS" as NavTab, label: "COMMUNITY SETTINGS", href: "/admin" }]
            : []),
          { id: "ATTENDANCE", label: "ATTENDANCE", href: "/admin/attendance" },
          { id: "SETTINGS", label: "SETTINGS", href: "/settings" },
        ]
      : [
          { id: "HOME", label: "HOME" },
          { id: "SCOREBOARD", label: "SCOREBOARD" },
          { id: "MY_DASHBOARD", label: "MY DASHBOARD", href: "/trainee" },
          { id: "DAILY_PUZZLE", label: "DAILY PUZZLE" },
          { id: "SETTINGS", label: "SETTINGS", href: "/settings" },
        ];

  return (
    <header className="w-full bg-[#fdfdfd] dark:bg-[#18181b] border-b border-[#d4d4d8] dark:border-[#27272a] shadow-xs transition-colors duration-300 ease-in-out">
      {/* Upper Utility Bar */}
      <div className="max-w-[1240px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Codeforces 3-Bar Brand Logo */}
        <div className="flex items-center gap-4">
          <CodeforcesBarsLogo />
        </div>

        {/* Right: Controls (Theme toggle, Search, Enter | Register) */}
        <div className="flex items-center gap-3 sm:gap-4 text-xs font-sans">
          {/* Server Time Display (Authentic CF style) */}
          <div className="hidden lg:flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400 font-mono">
            <span>Server time:</span>
            <span className="font-semibold text-gray-700 dark:text-gray-300">{serverTime || "12:00:00 UTC+3"}</span>
          </div>

          {/* Theme switcher */}
          <Button
            onClick={toggleTheme}
            variant="ghost"
            size="icon"
            title="Toggle between Classic Light & Dark Edition"
            aria-label="Toggle theme"
            className="h-auto w-auto cursor-pointer rounded border border-gray-300 bg-white p-1.5 text-gray-700 hover:border-blue-500 hover:bg-white hover:text-gray-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-800 dark:hover:text-gray-200"
          >
            {theme === "classic" ? (
              <Moon className="w-3.5 h-3.5 text-blue-600" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-500" />
            )}
          </Button>

          {/* Top Search Input */}
          <SearchInput
            value={searchQuery}
            onChange={(q) => onSearchChange?.(q)}
            clearable={false}
            className="w-32 sm:w-44"
            iconClassName="left-2 top-1.5 translate-y-0 text-gray-400"
            inputClassName="rounded border-gray-300 bg-white text-xs text-gray-800 shadow-none placeholder:text-gray-400 focus-visible:ring-0 focus-visible:outline-none focus:border-blue-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-gray-100 dark:focus:border-blue-400 pl-7 pr-2 py-1"
          />

          {/* Auth links: Enter | Register */}
          <div className="flex items-center gap-2 border-l border-gray-300 dark:border-zinc-700 pl-3">
            {session?.user ? (
              <div className="flex items-center gap-2.5">
                <Link
                  href={role === "ADMIN" ? "/admin" : isStaff ? "/admin/attendance" : "/trainee"}
                  className="font-bold text-[#0000ee] dark:text-[#38bdf8] hover:underline flex items-center gap-1"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>{session.user.name ?? "My Dashboard"}</span>
                </Link>
                <span className="text-gray-400">|</span>
                <Button
                  onClick={() => signOut({ callbackUrl: "/" })}
                  variant="ghost"
                  className="h-auto cursor-pointer bg-transparent px-0 py-0 font-normal text-gray-600 hover:bg-transparent hover:text-red-600 dark:text-gray-400"
                  title="Sign out"
                >
                  Logout
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-bold">
                <Link
                  href="/login"
                  className="text-[#0000ee] dark:text-[#38bdf8] hover:underline"
                >
                  Enter
                </Link>
                <span className="text-gray-400 font-normal">|</span>
                <Link
                  href="/register"
                  className="text-[#0000ee] dark:text-[#38bdf8] hover:underline"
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
                  <Button
                    key={tab.id}
                    variant="ghost"
                    onClick={() => onTabChange?.(tab.id)}
                    className={`h-auto cursor-pointer whitespace-nowrap rounded-none border-b-2 px-3 py-2 text-xs font-bold tracking-tight text-gray-700 transition-[color,background-color,border-color,box-shadow,transform] sm:px-4 sm:text-[13px] dark:text-gray-300 ${
                      isActive
                        ? "border-blue-600 bg-white text-blue-700 shadow-xs hover:bg-white hover:text-blue-700 dark:border-sky-400 dark:bg-zinc-900 dark:text-sky-400 dark:hover:bg-zinc-900 dark:hover:text-sky-400"
                        : "border-transparent text-gray-700 hover:bg-gray-200/60 hover:text-blue-600 dark:text-gray-300 dark:hover:bg-zinc-800/60 dark:hover:text-sky-300"
                    }`}
                  >
                    {tab.label}
                  </Button>
                );
              }

              return (
                <Link
                  key={tab.id}
                  href={tab.href || getTabHref(tab.id)}
                  className={`px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-bold tracking-tight whitespace-nowrap border-b-2 transition-[color,background-color,border-color,box-shadow,transform] cursor-pointer ${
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

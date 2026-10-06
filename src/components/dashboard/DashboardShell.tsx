// src/components/dashboard/DashboardShell.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Session } from "next-auth";
import { cn } from "@/lib/utils";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import { CodeforcesBarsLogo } from "@/components/codeforces/CodeforcesBarsLogo";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";
import { Moon, Sun, LogOut } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
}

const NAV_BY_ROLE: Record<string, NavItem[]> = {
  ADMIN: [
    { label: "HOME", href: "/" },
    { label: "SCOREBOARD", href: "/scoreboard" },
    { label: "COMMUNITY SETTINGS", href: "/admin" },
    { label: "ATTENDANCE", href: "/?tab=attendance" },
    { label: "DAILY PUZZLE", href: "/?tab=daily_puzzle" },
    { label: "SETTINGS", href: "/settings" },
  ],
  TRAINEE: [
    { label: "HOME", href: "/" },
    { label: "SCOREBOARD", href: "/scoreboard" },
    { label: "MY DASHBOARD", href: "/trainee" },
    { label: "ATTENDANCE", href: "/?tab=attendance" },
    { label: "DAILY PUZZLE", href: "/?tab=daily_puzzle" },
    { label: "SETTINGS", href: "/settings" },
  ],
};

const ROLE_HOME: Record<string, string> = {
  ADMIN: "/admin",
  TRAINEE: "/trainee",
};

export function DashboardShell({ session, children }: { session: Session; children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useCFTheme();
  const role = session.user.role;
  const navItems = NAV_BY_ROLE[role] ?? [];
  const [serverTime, setServerTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      setServerTime(new Date().toISOString().substring(11, 19) + " UTC");
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // The role home stays "active" on its subpages (e.g. /trainee/roadmap).
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const roleChipColor =
    role === "ADMIN"
      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
      : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ease-in-out ${
        theme === "classic" ? "bg-[#f5f5f5] text-[#222222]" : "bg-[#0d0e12] text-zinc-100"
      }`}
    >
      {/* Codeforces-style header (same chrome as the public first page) */}
      <header className="w-full bg-[#fdfdfd] dark:bg-[#18181b] border-b border-[#d4d4d8] dark:border-[#27272a] shadow-xs transition-colors duration-300 ease-in-out">
        {/* Upper utility bar */}
        <div className="max-w-[1240px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <CodeforcesBarsLogo />

          <div className="flex items-center gap-3 sm:gap-4 text-xs font-sans">
            {/* Server time display (authentic CF style) */}
            <div className="hidden lg:flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400 font-mono">
              <span>Server time:</span>
              <span className="font-semibold text-gray-700 dark:text-gray-300">
                {serverTime || "12:00:00 UTC"}
              </span>
            </div>

            {/* Theme switcher (shared with the first page) */}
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

            {/* Signed-in controls */}
            <div className="flex items-center gap-2 border-l border-gray-300 dark:border-zinc-700 pl-3">
              <span
                className={`hidden sm:inline-block font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${roleChipColor}`}
              >
                {role}
              </span>
              <Link
                href={ROLE_HOME[role] ?? "/trainee"}
                className="font-bold text-[#0000ee] dark:text-[#38bdf8] hover:underline truncate max-w-[140px]"
                title={session.user.name ?? "My Dashboard"}
              >
                {role === "ADMIN" ? "ICPC AAST Admin" : (session.user.name ?? "My Dashboard")}
              </Link>
              <span className="text-gray-400">|</span>
              <button
                onClick={() => signOut({ callbackUrl: "/" })}
                className="flex items-center gap-1 text-gray-600 dark:text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>

        {/* Role-aware tab navigation (Codeforces tab strip) */}
        <div className="bg-[#f0f0f0] dark:bg-[#1f1f23] border-t border-[#d4d4d8] dark:border-[#27272a]">
          <div className="max-w-[1240px] mx-auto px-4">
            <nav className="flex items-center overflow-x-auto no-scrollbar py-0.5">
              {navItems.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-bold tracking-tight whitespace-nowrap border-b-2 transition-all",
                      active
                        ? "border-blue-600 text-blue-700 dark:text-sky-400 dark:border-sky-400 bg-white dark:bg-zinc-900 shadow-xs"
                        : "border-transparent text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-sky-300 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60"
                    )}
                  >
                    {item.label.toUpperCase()}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Page content in the same 1240px Codeforces container as the first page */}
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-3 sm:px-4 py-4 sm:py-6">
        {children}
      </main>

      {/* Codeforces Authentic Footer */}
      <CodeforcesFooter />
    </div>
  );
}

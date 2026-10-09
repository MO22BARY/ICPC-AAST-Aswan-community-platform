// src/components/dashboard/DashboardShell.tsx
"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Session } from "next-auth";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import { CodeforcesNavbar, NavTab } from "@/components/codeforces/CodeforcesNavbar";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";

export function DashboardShell({
  session,
  children,
}: {
  session: Session;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { theme } = useCFTheme();

  const getActiveTab = (): NavTab => {
    if (pathname.startsWith("/admin/attendance")) return "ATTENDANCE";
    if (pathname.startsWith("/admin")) return "COMMUNITY_SETTINGS";
    if (pathname.startsWith("/trainee")) return "MY_DASHBOARD";
    if (pathname.startsWith("/settings")) return "SETTINGS";
    if (pathname.startsWith("/scoreboard")) return "SCOREBOARD";
    return "HOME";
  };

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ease-in-out ${
        theme === "classic" ? "bg-[#f5f5f5] text-[#222222]" : "bg-[#0d0e12] text-zinc-100"
      }`}
    >
      {/* Codeforces Header Navigation (Shared identically across all pages) */}
      <CodeforcesNavbar activeTab={getActiveTab()} />

      {/* Page content in the exact same 1240px Codeforces container */}
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-3 sm:px-4 py-4 sm:py-6">
        {children}
      </main>

      {/* Codeforces Authentic Footer */}
      <CodeforcesFooter />
    </div>
  );
}

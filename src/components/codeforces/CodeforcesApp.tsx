// src/components/codeforces/CodeforcesApp.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { CodeforcesNavbar, NavTab } from "./CodeforcesNavbar";
import { CodeforcesSidebar } from "./CodeforcesSidebar";
import { CodeforcesMainStream } from "./CodeforcesMainStream";
import { CodeforcesFooter } from "./CodeforcesFooter";
import { useCFTheme } from "@/context/CodeforcesThemeContext";

export function CodeforcesApp() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<NavTab>("HOME");
  const [searchQuery, setSearchQuery] = useState("");
  const { theme } = useCFTheme();

  // Support ?tab=scoreboard, ?tab=attendance, etc. in URL
  useEffect(() => {
    const tabParam = searchParams.get("tab")?.toUpperCase();
    if (tabParam === "SCOREBOARD") {
      setActiveTab("SCOREBOARD");
    } else if (tabParam === "HOME") {
      setActiveTab("HOME");
    } else if (tabParam === "ATTENDANCE") {
      // ONLY Admin can access attendance
      if (session?.user?.role === "ADMIN") {
        setActiveTab("ATTENDANCE");
      } else {
        setActiveTab("HOME");
      }
    } else if (session?.user && tabParam === "DAILY_PUZZLE") {
      setActiveTab("DAILY_PUZZLE");
    }
  }, [searchParams, session]);

  // If unauthenticated or trainee lands on forbidden tab, revert to HOME
  useEffect(() => {
    if (activeTab === "ATTENDANCE" && session?.user?.role !== "ADMIN") {
      setActiveTab("HOME");
    }
    if (!session?.user && activeTab !== "HOME" && activeTab !== "SCOREBOARD") {
      setActiveTab("HOME");
    }
  }, [session, activeTab]);

  const handleTabChange = (tab: NavTab) => {
    if (tab === "COMMUNITY_SETTINGS") {
      window.location.href = "/admin";
      return;
    }
    if (tab === "MY_DASHBOARD") {
      window.location.href = "/trainee";
      return;
    }
    if (tab === "SETTINGS") {
      window.location.href = "/settings";
      return;
    }
    if (tab === "ATTENDANCE") {
      if (session?.user?.role === "ADMIN") {
        window.location.href = "/admin/attendance";
      }
      return;
    }
    if (!session?.user && tab !== "HOME" && tab !== "SCOREBOARD") {
      // Unauthenticated users can only see HOME and SCOREBOARD
      window.location.href = "/login";
      return;
    }
    setActiveTab(tab);
    const targetUrl = tab === "HOME" ? "/" : `/?tab=${tab.toLowerCase()}`;
    window.history.pushState(null, "", targetUrl);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ease-in-out ${
        theme === "classic"
          ? "bg-[#f5f5f5] text-[#222222]"
          : "bg-[#0d0e12] text-zinc-100"
      }`}
    >
      {/* Codeforces Header Navigation */}
      <CodeforcesNavbar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Main 2-Column Codeforces Container */}
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-3 sm:px-4 py-4 sm:py-6">
        <div className="flex flex-col lg:flex-row gap-5">
          {/* Left / Center Stream (approx 75% width on desktop) */}
          <section className="flex-1 min-w-0">
            <CodeforcesMainStream
              activeTab={activeTab}
              onTabChange={handleTabChange}
              searchQuery={searchQuery}
            />
          </section>

          {/* Right Sidebar (.roundbox widgets, approx 25% width on desktop) */}
          <aside className="w-full lg:w-[280px] xl:w-[310px] shrink-0">
            <CodeforcesSidebar
              onNavigateTab={handleTabChange}
            />
          </aside>
        </div>
      </main>

      {/* Codeforces Authentic Footer */}
      <CodeforcesFooter />
    </div>
  );
}

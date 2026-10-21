// src/components/codeforces/CodeforcesApp.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { type NavTab } from "@/types";
import { canTakeAttendance } from "@/lib/roles";
import { CodeforcesSidebar } from "./CodeforcesSidebar";
import { CodeforcesMainStream } from "./CodeforcesMainStream";
import { CfPage } from "@/components/layout/cf-page";
import { CfTwoColumn } from "@/components/layout/cf-two-column";

export function CodeforcesApp() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<NavTab>("HOME");
  const [searchQuery, setSearchQuery] = useState("");

  // Support ?tab=scoreboard, ?tab=attendance, etc. in URL
  useEffect(() => {
    const tabParam = searchParams.get("tab")?.toUpperCase();
    if (tabParam === "SCOREBOARD") {
      setActiveTab("SCOREBOARD");
    } else if (tabParam === "HOME") {
      setActiveTab("HOME");
    } else if (tabParam === "ATTENDANCE") {
      // Attendance is a staff tab (admin or operations)
      setActiveTab(canTakeAttendance(session?.user?.role) ? "ATTENDANCE" : "HOME");
    } else if (session?.user && tabParam === "DAILY_PUZZLE") {
      setActiveTab("DAILY_PUZZLE");
    }
  }, [searchParams, session]);

  // If unauthenticated or trainee lands on forbidden tab, revert to HOME
  useEffect(() => {
    if (activeTab === "ATTENDANCE" && !canTakeAttendance(session?.user?.role)) {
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
      if (canTakeAttendance(session?.user?.role)) {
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
    <CfPage
      activeTab={activeTab}
      onTabChange={handleTabChange}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <CfTwoColumn
        main={
          <CodeforcesMainStream
            activeTab={activeTab}
            onTabChange={handleTabChange}
            searchQuery={searchQuery}
          />
        }
        sidebar={<CodeforcesSidebar onNavigateTab={handleTabChange} />}
      />
    </CfPage>
  );
}

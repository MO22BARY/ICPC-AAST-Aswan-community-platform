// src/components/codeforces/CodeforcesApp.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type NavTab } from "@/types";
import { canTakeAttendance } from "@/lib/roles";
import { CodeforcesSidebar } from "./CodeforcesSidebar";
import { CodeforcesMainStream } from "./CodeforcesMainStream";
import { WinterCampBanner } from "./WinterCampBanner";
import { CfPage } from "@/components/layout/cf-page";
import { CfTwoColumn } from "@/components/layout/cf-two-column";

// Tabs that live on their own route rather than as in-page feeds.
const ROUTE_TABS: Partial<Record<NavTab, string>> = {
  COMMUNITY_SETTINGS: "/admin",
  MY_DASHBOARD: "/trainee",
  SETTINGS: "/settings",
  ATTENDANCE: "/admin/attendance",
};

export function CodeforcesApp() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>("HOME");

  // Support ?tab=scoreboard, ?tab=attendance, etc. in URL. Anything
  // unrecognised or unavailable for this user falls back to HOME.
  useEffect(() => {
    const tabParam = searchParams.get("tab")?.toUpperCase() as NavTab | undefined;
    if (!tabParam) {
      setActiveTab("HOME");
      return;
    }
    if (tabParam === "SCOREBOARD" || tabParam === "HOME") {
      setActiveTab(tabParam);
    } else if (tabParam === "ATTENDANCE") {
      setActiveTab(canTakeAttendance(session?.user?.role) ? "ATTENDANCE" : "HOME");
    } else if (tabParam === "DAILY_PUZZLE" && session?.user) {
      setActiveTab("DAILY_PUZZLE");
    } else {
      setActiveTab("HOME");
    }
  }, [searchParams, session]);

  // If unauthenticated or trainee lands on a forbidden in-page tab, revert to HOME.
  useEffect(() => {
    if (activeTab === "ATTENDANCE" && !canTakeAttendance(session?.user?.role)) {
      setActiveTab("HOME");
    }
    if (!session?.user && activeTab !== "HOME" && activeTab !== "SCOREBOARD") {
      setActiveTab("HOME");
    }
  }, [session, activeTab]);

  const handleTabChange = (tab: NavTab) => {
    const route = ROUTE_TABS[tab];
    if (route) {
      // Attendance is staff-only; unauthenticated users are sent to login.
      if (tab === "ATTENDANCE" && !canTakeAttendance(session?.user?.role)) return;
      if (!session?.user && tab !== "SCOREBOARD" && tab !== "HOME") {
        router.push("/login");
        return;
      }
      router.push(route);
      return;
    }

    if (!session?.user && tab !== "HOME" && tab !== "SCOREBOARD") {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/?tab=${tab.toLowerCase()}`)}`);
      return;
    }

    setActiveTab(tab);
    const targetUrl = tab === "HOME" ? pathname : `${pathname}?tab=${tab.toLowerCase()}`;
    router.replace(targetUrl);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <CfPage activeTab={activeTab} onTabChange={handleTabChange} hasSidebar>
      <WinterCampBanner />
      <CfTwoColumn
        main={
          <CodeforcesMainStream activeTab={activeTab} onTabChange={handleTabChange} />
        }
        sidebar={<CodeforcesSidebar onNavigateTab={handleTabChange} />}
      />
    </CfPage>
  );
}

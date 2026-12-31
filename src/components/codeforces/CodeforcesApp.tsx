// src/components/codeforces/CodeforcesApp.tsx
"use client";

import React, { Suspense, useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type NavTab } from "@/types";
import { canTakeAttendance, isStaff } from "@/lib/roles";
import { useApi } from "@/hooks/use-api";
import { useTrainingRooms } from "@/lib/rooms-store";
import { CodeforcesSidebar, type AttentionRow } from "./CodeforcesSidebar";
import { NextUpLine } from "./NextUpLine";
import { CodeforcesMainStream } from "./CodeforcesMainStream";
import { WinterCampBanner } from "./WinterCampBanner";
import { CampStatus } from "@/components/camp/CampStatus";
import { CfPage } from "@/components/layout/cf-page";
import { CfTwoColumn } from "@/components/layout/cf-two-column";

// Tabs that live on their own route rather than as in-page feeds.
const ROUTE_TABS: Partial<Record<NavTab, string>> = {
  COMMUNITY_SETTINGS: "/admin",
  MY_DASHBOARD: "/trainee",
  SETTINGS: "/settings",
  ATTENDANCE: "/admin/attendance",
};

const NOTHING_AHEAD: AttentionRow[] = [];

/** Reads ?tab= on its own, so the rest of the page is ready-made HTML that any server can hand out. */
function TabParam({ onChange }: { onChange: (tab: string | null) => void }) {
  const tab = useSearchParams().get("tab");
  useEffect(() => onChange(tab), [tab, onChange]);
  return null;
}

export function CodeforcesApp() {
  const { data: session } = useSession();
  const [requestedTab, setRequestedTab] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>("HOME");
  const attention = useApi<{ items: AttentionRow[] }>("/api/attention").data?.items ?? NOTHING_AHEAD;
  const trainingRooms = useTrainingRooms();

  // Support ?tab=scoreboard, ?tab=attendance, etc. in URL. Anything
  // unrecognised or unavailable for this user falls back to HOME.
  useEffect(() => {
    const tabParam = requestedTab?.toUpperCase() as NavTab | undefined;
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
  }, [requestedTab, session]);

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
      <Suspense>
        <TabParam onChange={setRequestedTab} />
      </Suspense>
      <WinterCampBanner />
      <CfTwoColumn
        main={
          <>
            {activeTab === "HOME" && <CampStatus />}
            {activeTab === "HOME" && (
              <NextUpLine
                attention={attention}
                rooms={session?.user && !isStaff(session.user.role) ? trainingRooms.rooms : null}
              />
            )}
            <CodeforcesMainStream activeTab={activeTab} onTabChange={handleTabChange} />
          </>
        }
        sidebar={
          <CodeforcesSidebar
            onNavigateTab={handleTabChange}
            attention={attention}
            trainingRooms={trainingRooms}
          />
        }
      />
    </CfPage>
  );
}

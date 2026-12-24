// src/components/dashboard/DashboardShell.tsx
"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Session } from "next-auth";
import { type NavTab } from "@/types";
import { CfPage } from "@/components/layout/cf-page";

export function DashboardShell({
  session,
  children,
}: {
  session: Session;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const getActiveTab = (): NavTab => {
    if (pathname.startsWith("/admin/attendance")) return "ATTENDANCE";
    if (pathname.startsWith("/admin")) return "COMMUNITY_SETTINGS";
    if (pathname.startsWith("/trainee")) return "MY_DASHBOARD";
    if (pathname.startsWith("/duels")) return "DUELS";
    if (pathname.startsWith("/champions-league")) return "CHAMPIONS_LEAGUE";
    if (pathname.startsWith("/settings")) return "SETTINGS";
    if (pathname.startsWith("/scoreboard")) return "SCOREBOARD";
    return "HOME";
  };

  return <CfPage activeTab={getActiveTab()}>{children}</CfPage>;
}

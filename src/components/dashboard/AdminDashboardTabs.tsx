// src/components/dashboard/AdminDashboardTabs.tsx
"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { AdminAnnouncementsManager } from "@/components/dashboard/AdminAnnouncementsManager";
import { AdminLearningHubManager } from "@/components/dashboard/AdminLearningHubManager";
import { AdminTrainingRoomsManager } from "@/components/dashboard/AdminTrainingRoomsManager";
import { AdminGroupsManager } from "@/components/dashboard/AdminGroupsManager";
import { AdminCodeforcesSheetsManager } from "@/components/dashboard/AdminCodeforcesSheetsManager";
import { AdminDailyPuzzleManager } from "@/components/dashboard/AdminDailyPuzzleManager";
import { AdminXpAdjustManager } from "@/components/dashboard/AdminXpAdjustManager";
import {
  Megaphone,
  BookOpen,
  Building2,
  Users,
  FileSpreadsheet,
  Sparkles,
  Coins,
} from "lucide-react";
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import {
  type GroupManagerUserRecord,
  SquadRecord,
} from "@/components/dashboard/AdminGroupsManager";
import { type SheetRecord } from "@/components/dashboard/AdminCodeforcesSheetsManager";

export interface AdminDashboardTabsProps {
  users: GroupManagerUserRecord[];
  squadOptions: SquadRecord[];
  trainees: TraineeMasterRecord[];
  sheets?: SheetRecord[];
  // The admin page still passes these; neither tab renders them today.
  squads?: unknown[];
  groups?: unknown[];
}

type AdminTabKey =
  | "announcements"
  | "learning"
  | "rooms"
  | "groups"
  | "sheets"
  | "xp"
  | "puzzle";

const ADMIN_TABS: AdminTabKey[] = [
  "announcements",
  "learning",
  "rooms",
  "groups",
  "sheets",
  "xp",
  "puzzle",
];

function parseTabParam(value: string | null | undefined): AdminTabKey | null {
  const candidate = value?.toLowerCase();
  return ADMIN_TABS.find((tab) => tab === candidate) ?? null;
}

export function AdminDashboardTabs({
  users,
  squadOptions,
  trainees,
  sheets = [],
}: AdminDashboardTabsProps) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<AdminTabKey>("announcements");

  useEffect(() => {
    const requested = parseTabParam(searchParams.get("tab"));
    if (requested) setTab(requested);
  }, [searchParams]);

  // pushState below keeps the router from refetching, so Back/Forward must be
  // read from location directly.
  useEffect(() => {
    const restoreFromUrl = () => {
      const requested = parseTabParam(
        new URLSearchParams(window.location.search).get("tab")
      );
      if (requested) setTab(requested);
    };
    window.addEventListener("popstate", restoreFromUrl);
    return () => window.removeEventListener("popstate", restoreFromUrl);
  }, []);

  const handleTabClick = (newTab: AdminTabKey) => {
    setTab(newTab);
    window.history.pushState(null, "", `/admin?tab=${newTab}`);
  };

  return (
    <div className="space-y-5">
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
        <SegmentedToggle<AdminTabKey>
          ariaLabel="Admin dashboard sections"
          tone="tinted"
          activeClassName="bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
          inactiveClassName="bg-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-zinc-800 dark:hover:text-white"
          pillClassName="rounded-lg px-3 py-2 whitespace-nowrap transition-colors"
          className="min-w-max flex-nowrap gap-1 whitespace-nowrap"
          value={tab}
          onChange={handleTabClick}
          options={[
            {
              value: "announcements",
              icon: <Megaphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />,
              label: <span>Announcements</span>,
            },
            {
              value: "learning",
              icon: <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />,
              label: <span>Learning hub</span>,
            },
            {
              value: "rooms",
              icon: <Building2 className="w-3.5 h-3.5 text-amber-500" />,
              label: <span>Rooms</span>,
            },
            {
              value: "groups",
              icon: <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />,
              label: <span>Groups</span>,
            },
            {
              value: "sheets",
              icon: (
                <FileSpreadsheet className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              ),
              label: <span>Sheets</span>,
            },
            {
              value: "xp",
              icon: <Coins className="w-3.5 h-3.5 text-amber-500" />,
              label: <span>XP</span>,
            },
            {
              value: "puzzle",
              icon: <Sparkles className="w-3.5 h-3.5 text-amber-500" />,
              label: <span>Challenge</span>,
            },
          ]}
        />
      </div>

      {tab === "announcements" && <AdminAnnouncementsManager />}

      {tab === "learning" && <AdminLearningHubManager />}

      {tab === "rooms" && (
        <AdminTrainingRoomsManager squads={squadOptions} trainees={trainees} />
      )}

      {tab === "groups" && (
        <AdminGroupsManager initialSquads={squadOptions} allUsers={users} />
      )}

      {tab === "sheets" && <AdminCodeforcesSheetsManager initialSheets={sheets} />}

      {tab === "xp" && <AdminXpAdjustManager trainees={trainees} />}

      {tab === "puzzle" && <AdminDailyPuzzleManager />}
    </div>
  );
}

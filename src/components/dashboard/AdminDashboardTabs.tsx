// src/components/dashboard/AdminDashboardTabs.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { AdminAnnouncementsManager } from "@/components/dashboard/AdminAnnouncementsManager";
import { AdminLearningHubManager } from "@/components/dashboard/AdminLearningHubManager";
import { AdminTrainingRoomsManager } from "@/components/dashboard/AdminTrainingRoomsManager";
import { AdminGroupsManager } from "@/components/dashboard/AdminGroupsManager";
import { AdminCodeforcesSheetsManager } from "@/components/dashboard/AdminCodeforcesSheetsManager";
import { AdminDailyPuzzleManager } from "@/components/dashboard/AdminDailyPuzzleManager";
import {
  Megaphone,
  BookOpen,
  Building2,
  Users,
  FileSpreadsheet,
  Sparkles,
} from "lucide-react";
import { TraineeMasterRecord } from "@/lib/master-plan-data";

export interface AdminDashboardTabsProps {
  users: any[];
  squads: any[];
  squadOptions: { id: string; name: string; description: string | null; memberCount: number }[];
  trainees: TraineeMasterRecord[];
  groups: any[];
  sheets?: any[];
}

type AdminTabKey =
  | "announcements"
  | "learning"
  | "rooms"
  | "groups"
  | "sheets"
  | "puzzle";

export function AdminDashboardTabs({
  users,
  squads,
  squadOptions,
  trainees,
  groups,
  sheets = [],
}: AdminDashboardTabsProps) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<AdminTabKey>("announcements");
  useEffect(() => {
    const requestedTab = searchParams.get("tab")?.toLowerCase();
    if (
      requestedTab === "learning" ||
      requestedTab === "rooms" ||
      requestedTab === "groups" ||
      requestedTab === "sheets" ||
      requestedTab === "announcements" ||
      requestedTab === "puzzle"
    ) {
      setTab(requestedTab as AdminTabKey);
    }
  }, [searchParams]);

  const handleTabClick = (newTab: AdminTabKey) => {
    setTab(newTab);
    const targetUrl = `/admin?tab=${newTab}`;
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", targetUrl);
    }
  };

  return (
    <div className="space-y-5">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-max items-center gap-1">
          {/* Tab 1: Announcements */}
          <button
            onClick={() => handleTabClick("announcements")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === "announcements"
                ? "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            <Megaphone className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>Announcements</span>
          </button>

          {/* Tab 2: Learning Hub (Curriculum, Slides, Recordings & Code Tips) */}
          <button
            onClick={() => handleTabClick("learning")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === "learning"
                ? "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>Learning hub</span>
          </button>

          {/* Tab 3: Training Rooms & Sessions */}
          <button
            onClick={() => handleTabClick("rooms")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === "rooms"
                ? "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-amber-500" />
            <span>Rooms</span>
          </button>

          {/* Tab 4: Groups & Trainees */}
          <button
            onClick={() => handleTabClick("groups")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === "groups"
                ? "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>Groups</span>
          </button>

          {/* Tab 5: Sheets (Codeforces Links) */}
          <button
            onClick={() => handleTabClick("sheets")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === "sheets"
                ? "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-purple-600" />
            <span>Sheets</span>
          </button>

          {/* Tab 6: Daily Challenge / لغز اليوم */}
          <button
            onClick={() => handleTabClick("puzzle")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === "puzzle"
                ? "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Challenge</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Announcements */}
      {tab === "announcements" && <AdminAnnouncementsManager />}

      {/* Tab 2: Learning Hub (Curriculum, Slides, Recordings & MCQ Check-ins) */}
      {tab === "learning" && <AdminLearningHubManager />}

      {/* Tab 3: Training Rooms & Live Sessions */}
      {tab === "rooms" && (
        <AdminTrainingRoomsManager squads={squadOptions} trainees={trainees} />
      )}

      {/* Tab 4: Groups & Enrolling Trainees */}
      {tab === "groups" && (
        <AdminGroupsManager
          initialSquads={squadOptions}
          allUsers={users}
          trainees={trainees}
        />
      )}

      {/* Tab 5: Problem Sheets with Codeforces Links */}
      {tab === "sheets" && (
        <AdminCodeforcesSheetsManager
          initialSheets={sheets}
          squadOptions={squadOptions}
        />
      )}

      {/* Tab 6: Daily Challenge Management */}
      {tab === "puzzle" && <AdminDailyPuzzleManager />}
    </div>
  );
}

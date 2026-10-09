// src/components/dashboard/AdminDashboardTabs.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { AdminAnnouncementsManager } from "@/components/dashboard/AdminAnnouncementsManager";
import { AdminTrainingRoomsManager } from "@/components/dashboard/AdminTrainingRoomsManager";
import { AdminGroupsManager } from "@/components/dashboard/AdminGroupsManager";
import { AdminCodeforcesSheetsManager } from "@/components/dashboard/AdminCodeforcesSheetsManager";
import { AdminDailyPuzzleManager } from "@/components/dashboard/AdminDailyPuzzleManager";
import { InstructorAttendance } from "@/components/master-plan/InstructorAttendance";
import {
  CalendarCheck,
  Megaphone,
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

type AdminTabKey = "attendance" | "announcements" | "rooms" | "groups" | "sheets" | "puzzle";

export function AdminDashboardTabs({
  users,
  squads,
  squadOptions,
  trainees,
  groups,
  sheets = [],
}: AdminDashboardTabsProps) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<AdminTabKey>("attendance");

  useEffect(() => {
    const requestedTab = searchParams.get("tab")?.toLowerCase();
    if (
      requestedTab === "attendance" ||
      requestedTab === "rooms" ||
      requestedTab === "groups" ||
      requestedTab === "sheets" ||
      requestedTab === "announcements" ||
      requestedTab === "puzzle"
    ) {
      setTab(requestedTab as AdminTabKey);
    }
  }, [searchParams]);

  return (
    <div className="space-y-4">
      {/* Codeforces Sub-tab Bar */}
      <div className="border-b border-gray-300 dark:border-zinc-800 flex items-center justify-between gap-2 overflow-x-auto text-xs font-bold no-scrollbar">
        <div className="flex items-center gap-1">
          {/* Tab 0: Attendance (الحضور والتفاعل) */}
          <button
            onClick={() => setTab("attendance")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "attendance"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>ATTENDANCE (الحضور)</span>
          </button>

          {/* Tab 1: Announcements */}
          <button
            onClick={() => setTab("announcements")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "announcements"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Megaphone className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>ANNOUNCEMENTS</span>
          </button>

          {/* Tab 2: Training Rooms & Sessions */}
          <button
            onClick={() => setTab("rooms")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "rooms"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-amber-500" />
            <span>TRAINING ROOMS</span>
          </button>

          {/* Tab 3: Groups & Trainees */}
          <button
            onClick={() => setTab("groups")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "groups"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>GROUPS ({squads.length})</span>
          </button>

          {/* Tab 4: Sheets (Codeforces Links) */}
          <button
            onClick={() => setTab("sheets")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "sheets"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-purple-600" />
            <span>SHEETS ({sheets.length})</span>
          </button>

          {/* Tab 5: Daily Challenge / لغز اليوم */}
          <button
            onClick={() => setTab("puzzle")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "puzzle"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>DAILY CHALLENGE</span>
          </button>
        </div>
      </div>

      {/* Tab 0: Attendance (الحضور والتفاعل) */}
      {tab === "attendance" && (
        <InstructorAttendance trainees={trainees} groups={groups} />
      )}

      {/* Tab 1: Announcements */}
      {tab === "announcements" && <AdminAnnouncementsManager />}

      {/* Tab 2: Training Rooms & Live Sessions */}
      {tab === "rooms" && (
        <AdminTrainingRoomsManager squads={squadOptions} trainees={trainees} />
      )}

      {/* Tab 3: Groups & Enrolling Trainees */}
      {tab === "groups" && (
        <AdminGroupsManager
          initialSquads={squadOptions}
          allUsers={users}
          trainees={trainees}
        />
      )}

      {/* Tab 4: Problem Sheets with Codeforces Links */}
      {tab === "sheets" && (
        <AdminCodeforcesSheetsManager
          initialSheets={sheets}
          squadOptions={squadOptions}
        />
      )}

      {/* Tab 5: Daily Challenge Management */}
      {tab === "puzzle" && <AdminDailyPuzzleManager />}
    </div>
  );
}

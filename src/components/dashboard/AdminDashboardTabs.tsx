// src/components/dashboard/AdminDashboardTabs.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { UsersTable } from "@/components/dashboard/UsersTable";
import { SquadsTable } from "@/components/dashboard/SquadsTable";
import { CreateSquadForm } from "@/components/dashboard/CreateSquadForm";
import { CreateSheetForm } from "@/components/dashboard/CreateSheetForm";
import { AdminAttendanceManager } from "@/components/master-plan/AdminAttendanceManager";
import { AdminAnnouncementsManager } from "@/components/dashboard/AdminAnnouncementsManager";
import { AdminSheetsManager } from "@/components/dashboard/AdminSheetsManager";
import {
  Users,
  Building2,
  CalendarCheck,
  FileSpreadsheet,
  Megaphone,
} from "lucide-react";
import {
  TraineeMasterRecord,
  TrainingGroup,
  getRoomForGroup as defaultGetRoomForGroup,
} from "@/lib/master-plan-data";

export interface AdminDashboardTabsProps {
  users: any[];
  squads: any[];
  squadOptions: { id: string; name: string; description: string | null; memberCount: number }[];
  trainees: TraineeMasterRecord[];
  groups: TrainingGroup[];
  sheets?: any[];
  getRoomForGroup?: (groupName: string) => string;
}

type AdminTabKey = "announcements" | "users" | "attendance" | "squads" | "sheets";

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
  const [selectedSquadFilter, setSelectedSquadFilter] = useState<string>("all");

  useEffect(() => {
    const requestedTab = searchParams.get("tab")?.toLowerCase();
    if (
      requestedTab === "users" ||
      requestedTab === "squads" ||
      requestedTab === "attendance" ||
      requestedTab === "sheets" ||
      requestedTab === "announcements"
    ) {
      setTab(requestedTab as AdminTabKey);
    }
  }, [searchParams]);

  const handleSelectSquadFromTable = (squadId: string) => {
    setSelectedSquadFilter(squadId);
    setTab("users");
  };

  return (
    <div className="space-y-4">
      {/* Codeforces Sub-tab Bar */}
      <div className="border-b border-gray-300 dark:border-zinc-800 flex items-center justify-between gap-2 overflow-x-auto text-xs font-bold no-scrollbar">
        <div className="flex items-center gap-1">
          {/* Tab 0: Announcements */}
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

          {/* Tab 1: Members */}
          <button
            onClick={() => setTab("users")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "users"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>MEMBERS ({users.length})</span>
          </button>

          {/* Tab 2: Attendance */}
          <button
            onClick={() => setTab("attendance")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "attendance"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>ATTENDANCE &amp; XP</span>
          </button>

          {/* Tab 3: Cohorts & Labs */}
          <button
            onClick={() => setTab("squads")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "squads"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-amber-500" />
            <span>COHORTS ({squads.length})</span>
          </button>

          {/* Tab 4: Curriculum Sheets */}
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
        </div>

        {/* Quick Action Button in Header */}
        <div className="flex items-center gap-2 py-1 shrink-0">
          {(tab === "users" || tab === "squads") && <CreateSquadForm />}
          {tab === "sheets" && (
            <CreateSheetForm visibility="GLOBAL" triggerLabel="+ Add Sheet" />
          )}
        </div>
      </div>

      {/* Tab 0: Announcements Management */}
      {tab === "announcements" && <AdminAnnouncementsManager />}

      {/* Tab 1: Clean User Directory */}
      {tab === "users" && (
        <UsersTable
          initialUsers={users}
          squads={squadOptions}
          initialSquadFilter={selectedSquadFilter}
        />
      )}

      {/* Tab 2: Attendance & Sessions */}
      {tab === "attendance" && (
        <AdminAttendanceManager trainees={trainees} groups={groups} />
      )}

      {/* Tab 3: Clean Squads & Cohorts */}
      {tab === "squads" && (
        <SquadsTable
          squads={squadOptions}
          onSelectSquadFilter={handleSelectSquadFromTable}
          onNavigateToSheets={() => setTab("sheets")}
        />
      )}

      {/* Tab 4: Curriculum Sheets */}
      {tab === "sheets" && (
        <AdminSheetsManager initialSheets={sheets} squadOptions={squadOptions} />
      )}
    </div>
  );
}

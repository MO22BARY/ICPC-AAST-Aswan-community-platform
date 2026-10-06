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
import { AdminPlatformSettings } from "@/components/dashboard/AdminPlatformSettings";
import {
  Users,
  Building2,
  CalendarCheck,
  FileSpreadsheet,
  Megaphone,
  Settings,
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

type AdminTabKey = "announcements" | "users" | "squads" | "attendance" | "sheets" | "platform";

export function AdminDashboardTabs({
  users,
  squads,
  squadOptions,
  trainees,
  groups,
  sheets = [],
  getRoomForGroup = defaultGetRoomForGroup,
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
      requestedTab === "announcements" ||
      requestedTab === "platform"
    ) {
      setTab(requestedTab as AdminTabKey);
    }
  }, [searchParams]);

  const handleSelectSquadFromTable = (squadId: string) => {
    setSelectedSquadFilter(squadId);
    setTab("users");
  };

  return (
    <div className="space-y-6">
      {/* Codeforces Authentic Sub-tab Bar */}
      <div className="border-b border-gray-300 dark:border-zinc-800 flex items-center justify-between gap-3 overflow-x-auto text-xs font-bold no-scrollbar">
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

          {/* Tab 1: User Management */}
          <button
            onClick={() => setTab("users")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "users"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>TRAINEES &amp; MEMBERS</span>
            <span className="ml-1 text-[10px] font-mono opacity-70">({users.length})</span>
          </button>

          {/* Tab 2: Squad & Training Labs */}
          <button
            onClick={() => setTab("squads")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "squads"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-amber-500" />
            <span>COHORTS &amp; LABS</span>
            <span className="ml-1 text-[10px] font-mono opacity-70">({squads.length})</span>
          </button>

          {/* Tab 3: Attendance (XP) */}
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
            <span>CURRICULUM SHEETS</span>
            <span className="ml-1 text-[10px] font-mono opacity-70">({sheets.length})</span>
          </button>

          {/* Tab 5: Platform & System Config */}
          <button
            onClick={() => setTab("platform")}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "platform"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Settings className="w-3.5 h-3.5 text-gray-500" />
            <span>PLATFORM CONFIG</span>
          </button>
        </div>

        {/* Action Buttons in Tab Header */}
        <div className="flex items-center gap-2 py-1 shrink-0">
          {(tab === "users" || tab === "squads") && <CreateSquadForm />}

          {tab === "sheets" && (
            <>
              <CreateSheetForm visibility="GLOBAL" triggerLabel="New Global Sheet" />
              <CreateSheetForm
                visibility="SQUAD"
                squadOptions={squadOptions}
                triggerLabel="New Group Sheet"
              />
            </>
          )}
        </div>
      </div>

      {/* Tab 0: Announcements Management */}
      {tab === "announcements" && <AdminAnnouncementsManager />}

      {/* Tab 1: Clean User Management Table */}
      {tab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">Community Member Directory</h2>
              <p className="text-xs text-muted-foreground">
                Manage registered community members, assign training cohorts &amp; labs, promote administrators, and generate temporary passwords.
              </p>
            </div>
          </div>

          <UsersTable
            initialUsers={users}
            squads={squadOptions}
            initialSquadFilter={selectedSquadFilter}
          />
        </div>
      )}

      {/* Tab 2: Clean Squad & Lab Management Table */}
      {tab === "squads" && (
        <div className="space-y-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight">Training Groups &amp; Physical Labs</h2>
            <p className="text-xs text-muted-foreground">
              Cohorts mapped across physical training labs (Room 101, Room 102, Room 201). Manage enrolled members and group-scoped problem sheets.
            </p>
          </div>

          <SquadsTable
            squads={squadOptions}
            onSelectSquadFilter={handleSelectSquadFromTable}
            onNavigateToSheets={() => setTab("sheets")}
          />
        </div>
      )}

      {/* Tab 3: Attendance & Sessions */}
      {tab === "attendance" && (
        <div className="space-y-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight">Live Attendance &amp; XP Engine</h2>
            <p className="text-xs text-muted-foreground">
              Record trainee presence for training sessions and bootcamps. Awards +30 XP (+50 XP for bootcamps, +5 XP for active participation) directly to the XP ledger and scoreboard.
            </p>
          </div>

          <AdminAttendanceManager trainees={trainees} groups={groups} />
        </div>
      )}

      {/* Tab 4: Curriculum Sheets */}
      {tab === "sheets" && (
        <AdminSheetsManager initialSheets={sheets} squadOptions={squadOptions} />
      )}

      {/* Tab 5: Platform Settings & Sync */}
      {tab === "platform" && <AdminPlatformSettings />}
    </div>
  );
}

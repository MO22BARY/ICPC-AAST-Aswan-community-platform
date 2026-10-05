// src/components/dashboard/AdminDashboardTabs.tsx
"use client";

import React, { useState } from "react";
import { UsersTable } from "@/components/dashboard/UsersTable";
import { SquadsTable } from "@/components/dashboard/SquadsTable";
import { CreateSquadForm } from "@/components/dashboard/CreateSquadForm";
import { CreateSheetForm } from "@/components/dashboard/CreateSheetForm";
import { AdminAttendanceManager } from "@/components/master-plan/AdminAttendanceManager";
import { Card } from "@/components/ui/card";
import {
  Users,
  Building2,
  CalendarCheck,
  FileSpreadsheet,
} from "lucide-react";
import { TraineeMasterRecord, TrainingGroup, getRoomForGroup as defaultGetRoomForGroup } from "@/lib/master-plan-data";

export interface AdminDashboardTabsProps {
  users: any[];
  squads: any[];
  squadOptions: { id: string; name: string; description: string | null; memberCount: number }[];
  trainees: TraineeMasterRecord[];
  groups: TrainingGroup[];
  getRoomForGroup?: (groupName: string) => string;
}

export function AdminDashboardTabs({
  users,
  squads,
  squadOptions,
  trainees,
  groups,
  getRoomForGroup = defaultGetRoomForGroup,
}: AdminDashboardTabsProps) {
  const [tab, setTab] = useState<"users" | "squads" | "attendance" | "sheets">("users");
  const [selectedSquadFilter, setSelectedSquadFilter] = useState<string>("all");

  const handleSelectSquadFromTable = (squadId: string) => {
    setSelectedSquadFilter(squadId);
    setTab("users");
  };

  return (
    <div className="space-y-6">
      {/* Codeforces Authentic Sub-tab Bar */}
      <div className="border-b border-gray-300 dark:border-zinc-800 flex items-center justify-between gap-3 overflow-x-auto text-xs font-bold no-scrollbar">
        <div className="flex items-center gap-1">
          {/* Tab 1: User Management */}
          <button
            onClick={() => setTab("users")}
            className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "users"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>USER MANAGEMENT</span>
          </button>

          {/* Tab 2: Squad & Training Labs */}
          <button
            onClick={() => setTab("squads")}
            className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "squads"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-amber-500" />
            <span>SQUADS &amp; LABS</span>
          </button>

          {/* Tab 3: Attendance (XP) */}
          <button
            onClick={() => setTab("attendance")}
            className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "attendance"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>SESSION ATTENDANCE (XP)</span>
          </button>

          {/* Tab 4: Curriculum Sheets */}
          <button
            onClick={() => setTab("sheets")}
            className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "sheets"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-purple-600" />
            <span>CURRICULUM SHEETS</span>
          </button>
        </div>

        {/* Action Buttons in Tab Header */}
        <div className="flex items-center gap-2 py-1 shrink-0">
          {tab === "users" && (
            <CreateSquadForm />
          )}

          {tab === "squads" && (
            <CreateSquadForm />
          )}

          {tab === "sheets" && (
            <>
              <CreateSheetForm
                visibility="GLOBAL"
                triggerLabel="New Global Sheet"
              />
              <CreateSheetForm
                visibility="SQUAD"
                squadOptions={squadOptions}
                triggerLabel="New Group Sheet"
              />
            </>
          )}
        </div>
      </div>

      {/* Tab 1: Clean User Management Table */}
      {tab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold tracking-tight">Community User Management</h2>
              <p className="text-xs text-muted-foreground">
                Manage registered community members, assign training squads &amp; labs, promote administrators, and generate temporary passwords.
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
            <h2 className="text-lg font-bold tracking-tight">Training Groups &amp; Physical Labs</h2>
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
            <h2 className="text-lg font-bold tracking-tight">Live Attendance &amp; XP Engine</h2>
            <p className="text-xs text-muted-foreground">
              Record trainee presence for training sessions and bootcamps. Awards +30 XP (+50 XP for bootcamps, +5 XP for active participation) directly to the XP ledger.
            </p>
          </div>

          <AdminAttendanceManager
            trainees={trainees}
            groups={groups}
          />
        </div>
      )}

      {/* Tab 4: Curriculum Sheets */}
      {tab === "sheets" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-md border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50">
            <div>
              <h3 className="text-base font-bold">Curriculum Problem Sheets</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Create new GLOBAL sheets (available to all trainees in a level) or SQUAD sheets (targeted to a specific group).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <CreateSheetForm
                visibility="GLOBAL"
                triggerLabel="Create Global Sheet (+Level)"
              />
              <CreateSheetForm
                visibility="SQUAD"
                squadOptions={squadOptions}
                triggerLabel="Create Group Sheet"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Card className="p-4 space-y-2">
              <h4 className="font-bold text-sm">Global Level 0 &amp; Level 1 Roadmaps</h4>
              <p className="text-xs text-muted-foreground">
                Standard problem sheets automatically tracked from Codeforces for all trainees.
              </p>
              <div className="pt-2">
                <CreateSheetForm
                  visibility="GLOBAL"
                  triggerLabel="Add Global Sheet"
                />
              </div>
            </Card>

            <Card className="p-4 space-y-2">
              <h4 className="font-bold text-sm">Group Targeted Problem Sets</h4>
              <p className="text-xs text-muted-foreground">
                Assigned directly to Beginner, Accelerated, or Intermediate cohorts for lab sessions.
              </p>
              <div className="pt-2">
                <CreateSheetForm
                  visibility="SQUAD"
                  squadOptions={squadOptions}
                  triggerLabel="Add Group Sheet"
                />
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

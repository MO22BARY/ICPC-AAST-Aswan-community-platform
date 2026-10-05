// src/components/dashboard/AdminDashboardTabs.tsx
"use client";

import React, { useState } from "react";
import { UsersTable } from "@/components/dashboard/UsersTable";
import { CreateSquadForm } from "@/components/dashboard/CreateSquadForm";
import { CreateSheetForm } from "@/components/dashboard/CreateSheetForm";
import { AdminAttendanceManager } from "@/components/master-plan/AdminAttendanceManager";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  CalendarCheck,
  FileSpreadsheet,
  MapPin,
  Building2,
  Plus,
} from "lucide-react";
import { TraineeMasterRecord, TrainingGroup, getRoomForGroup as defaultGetRoomForGroup } from "@/lib/master-plan-data";

interface AdminDashboardTabsProps {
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
  const [tab, setTab] = useState<"members" | "attendance" | "sheets">("members");

  return (
    <div className="space-y-6">
      {/* Codeforces Sub-tab Bar */}
      <div className="border-b border-gray-300 dark:border-zinc-800 flex items-center justify-between gap-3 overflow-x-auto text-xs font-bold">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setTab("members")}
            className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "members"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
            <span>MEMBERS &amp; GROUPS</span>
          </button>

          <button
            onClick={() => setTab("attendance")}
            className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "attendance"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>SESSION ATTENDANCE (XP)</span>
          </button>

          <button
            onClick={() => setTab("sheets")}
            className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              tab === "sheets"
                ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900"
                : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-purple-600" />
            <span>CURRICULUM SHEETS</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 py-1">
          <CreateSheetForm
            visibility="GLOBAL"
            triggerLabel="New Global Sheet"
          />
          <CreateSheetForm
            visibility="SQUAD"
            squadOptions={squadOptions}
            triggerLabel="New Group Sheet"
          />
        </div>
      </div>

      {/* Tab: Members & Groups */}
      {tab === "members" && (
        <div className="space-y-8">
          {/* Active Groups Overview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold tracking-tight">Active Training Groups</h2>
                <p className="text-xs text-muted-foreground">
                  Community cohorts organized by level across the 3 physical lab rooms.
                </p>
              </div>
              <CreateSquadForm />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {squads.map((squad) => {
                const room = getRoomForGroup(squad.name);
                return (
                  <Card key={squad.id} className="shadow-xs hover:border-primary/50 transition-colors">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-bold truncate">{squad.name}</CardTitle>
                        <Badge variant="secondary" className="font-mono text-xs shrink-0">
                          {squad._count.members} trainees
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      <p className="text-muted-foreground text-[11px] line-clamp-2">
                        {squad.description || "Training group curriculum and problem sheets."}
                      </p>
                      <div className="pt-2 border-t flex items-center justify-between text-[11px] text-muted-foreground font-mono">
                        <span className="flex items-center gap-1 text-foreground font-medium">
                          <MapPin className="w-3 h-3 text-sky-500" />
                          {room}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Members Table */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight">Community Members &amp; Group Assignments</h2>
              <p className="text-xs text-muted-foreground">
                View all registered users, adjust system roles, and assign trainees directly to their training groups.
              </p>
            </div>

            <UsersTable initialUsers={users} squads={squadOptions} />
          </div>
        </div>
      )}

      {/* Tab: Attendance & Sessions */}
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

      {/* Tab: Curriculum Sheets */}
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

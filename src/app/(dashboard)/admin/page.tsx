// src/app/(dashboard)/admin/page.tsx
import { prisma } from "@/lib/prisma";
import { AdminDashboardTabs } from "@/components/dashboard/AdminDashboardTabs";
import { AdminSyncSolvesButton } from "@/components/dashboard/AdminSyncSolvesButton";
import { Button } from "@/components/ui/button";
import { Role } from "@prisma/client";
import { Globe, Trophy, Calendar, Users, Layers, FileText } from "lucide-react";
import Link from "next/link";
import {
  TraineeMasterRecord,
} from "@/lib/master-plan-data";

import { getAllUsers } from "@/lib/services/userService";
import { getAllSquads } from "@/lib/services/squadService";
import { getAllSheets } from "@/lib/services/sheetService";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Community Settings | ICPC AAST Aswan",
  description: "Simple, easy management for announcements, training rooms, groups, and sheets.",
};

export default async function AdminCommunitySettingsPage() {
  const [users, squads, sheets] = await Promise.all([
    getAllUsers(),
    getAllSquads(),
    getAllSheets(),
  ]);

  const totalTrainees = users.filter((u) => u.role === Role.TRAINEE).length;
  const totalGroups = squads.length;
  const totalSheets = sheets.length;

  const squadOptions = squads.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    memberCount: s.memberCount,
  }));

  // Prepare trainees list for attendance and group assignments (excluding admins)
  const defaultGroupName = squads.length > 0 ? squads[0].name : "Unassigned";
  const dbTrainees: TraineeMasterRecord[] = users
    .filter((u) => u.role !== Role.ADMIN && !u.email.toLowerCase().includes("admin"))
    .map((u) => {
    const groupName = u.squad?.name || defaultGroupName;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role as any,
      group: groupName,
      room: "",
      level: groupName.includes("0.5") ? 0.5 : groupName.includes("1") ? 1 : 0,
      cfHandle: u.cfHandle || u.email.split("@")[0],
      cfAvatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${u.id}`,
      cfRating: u.cfRating || 0,
      cfRank: u.cfRank || "Unrated",
      isVerified: u.isVerified,
      attendanceXp: 0,
      sheetsXp: 0,
      contestsXp: 0,
      dailyPuzzleXp: 0,
      learningHubXp: 0,
      totalXp: u.totalXp || 0,
      sessionsAttended: 0,
      sheetsCompleted: 0,
      contestsJoined: 0,
      puzzlesSolved: 0,
      materialsChecked: 0,
    };
  });

  const customGroupsList = squads.map((s) => ({
    id: s.id,
    name: s.name,
    room: "",
    description: s.description || "",
    level: undefined,
  }));

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col gap-5 border-b border-slate-200 pb-5 dark:border-slate-800 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400">
            Admin workspace
          </p>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Community settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage the essentials your community sees every day.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AdminSyncSolvesButton />

          <Button asChild size="sm" variant="outline" className="h-9 text-xs">
            <Link href="/" className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Feed</span>
            </Link>
          </Button>

          <Button asChild size="sm" variant="outline" className="h-9 text-xs">
            <Link href="/admin/attendance" className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Admin Attendance</span>
            </Link>
          </Button>

          <Button asChild size="sm" variant="outline" className="h-9 text-xs">
            <Link href="/?tab=scoreboard" className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Scoreboard</span>
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <Users className="mb-2 h-4 w-4 text-sky-600 dark:text-sky-400" />
          <p className="text-xl font-black text-slate-900 dark:text-white">{totalTrainees}</p>
          <p className="text-[11px] text-slate-500">Trainees</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <Layers className="mb-2 h-4 w-4 text-teal-600 dark:text-teal-400" />
          <p className="text-xl font-black text-slate-900 dark:text-white">{totalGroups}</p>
          <p className="text-[11px] text-slate-500">Groups</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <FileText className="mb-2 h-4 w-4 text-amber-600 dark:text-amber-400" />
          <p className="text-xl font-black text-slate-900 dark:text-white">{totalSheets}</p>
          <p className="text-[11px] text-slate-500">Sheets</p>
        </div>
      </div>

      <AdminDashboardTabs
        users={users}
        squads={squads}
        squadOptions={squadOptions}
        trainees={dbTrainees}
        groups={customGroupsList}
        sheets={sheets}
      />
    </div>
  );
}

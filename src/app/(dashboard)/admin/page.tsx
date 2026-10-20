// src/app/(dashboard)/admin/page.tsx
import { prisma } from "@/lib/prisma";
import { AdminDashboardTabs } from "@/components/dashboard/AdminDashboardTabs";
import { AdminSyncSolvesButton } from "@/components/dashboard/AdminSyncSolvesButton";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/data-display/stat-card";
import { Role } from "@prisma/client";
import { Globe, Trophy, Calendar, Users, Layers, FileText } from "lucide-react";
import Link from "next/link";
import {
  TraineeMasterRecord,
} from "@/lib/master-plan-data";

import { getAllUsers } from "@/lib/services/userService";
import { getAllSquads } from "@/lib/services/squadService";
import { getAllSheets } from "@/lib/services/sheetService";
import { getXpBucketsByUser } from "@/lib/services/xpService";
import { deriveSquadLevel } from "@/lib/squad-level";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Community Settings | ICPC AAST Aswan",
  description: "Simple, easy management for announcements, training rooms, groups, and sheets.",
};

export default async function AdminCommunitySettingsPage() {
  const [users, squads, sheets, rooms, bucketsByUser] = await Promise.all([
    getAllUsers(),
    getAllSquads(),
    getAllSheets(),
    prisma.trainingRoom.findMany({
      select: { assignedGroupId: true, name: true, roomNumber: true },
    }),
    getXpBucketsByUser(),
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

  const roomByGroupId = new Map(
    rooms.filter((room) => room.assignedGroupId).map((room) => [room.assignedGroupId, room.roomNumber || room.name])
  );

  // Prepare trainees list for attendance and group assignments (excluding admins)
  const dbTrainees: TraineeMasterRecord[] = users
    .filter((u) => u.role === Role.TRAINEE)
    .map((u) => {
    const groupName = u.squad?.name || "Unassigned";
    const buckets = bucketsByUser.get(u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      group: groupName,
      room: (u.squad?.id && roomByGroupId.get(u.squad.id)) || "Unassigned",
      level: deriveSquadLevel(u.squad?.name),
      cfHandle: u.cfHandle || "",
      cfAvatar: u.cfAvatar || "",
      cfRating: u.cfRating || 0,
      cfRank: u.cfRank || "Unrated",
      isVerified: u.isVerified,
      attendanceXp: buckets?.attendanceXp ?? 0,
      sheetsXp: buckets?.sheetsXp ?? 0,
      contestsXp: buckets?.contestsXp ?? 0,
      dailyPuzzleXp: buckets?.dailyPuzzleXp ?? 0,
      learningHubXp: buckets?.learningHubXp ?? 0,
      totalXp: u.totalXp || 0,
      sessionsAttended: u._count.attendances,
      sheetsCompleted: buckets?.sheetsCompleted ?? 0,
      contestsJoined: buckets?.contestsJoined ?? 0,
      puzzlesSolved: buckets?.puzzlesSolved ?? 0,
      materialsChecked: buckets?.materialsChecked ?? 0,
    };
  });

  const customGroupsList = squads.map((s) => ({
    id: s.id,
    name: s.name,
    room: roomByGroupId.get(s.id) || "Unassigned",
    description: s.description || "",
    level: deriveSquadLevel(s.name),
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
        <StatCard variant="glass" accent="sky" icon={Users} label="Trainees" value={totalTrainees} className="p-3" />
        <StatCard variant="glass" accent="teal" icon={Layers} label="Groups" value={totalGroups} className="p-3" />
        <StatCard variant="glass" accent="amber" icon={FileText} label="Sheets" value={totalSheets} className="p-3" />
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

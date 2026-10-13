// src/app/(dashboard)/admin/page.tsx
import { prisma } from "@/lib/prisma";
import { AdminDashboardTabs } from "@/components/dashboard/AdminDashboardTabs";
import { AdminSyncSolvesButton } from "@/components/dashboard/AdminSyncSolvesButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Role } from "@prisma/client";
import { Globe, Trophy, Calendar, BookOpen } from "lucide-react";
import Link from "next/link";
import {
  TraineeMasterRecord,
  INITIAL_MASTER_TRAINEES,
  INITIAL_TRAINING_GROUPS,
  INITIAL_MASTER_MATERIALS,
  getRoomForGroup,
} from "@/lib/master-plan-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Community Settings | ICPC AAST Aswan",
  description: "Simple, easy management for announcements, training rooms, groups, and sheets.",
};

export default async function AdminCommunitySettingsPage() {
  const [users, squads, sheets] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        squadId: true,
        cfHandle: true,
        createdAt: true,
        squad: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.squad.findMany({
      include: {
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.sheet.findMany({
      include: {
        tasks: { orderBy: { order: "asc" } },
        squad: { select: { id: true, name: true } },
      },
      orderBy: [{ level: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const totalUsers = users.length;
  const totalTrainees = users.filter((u) => u.role === Role.TRAINEE).length;
  const totalGroups = squads.length;
  const totalSheets = sheets.length;

  const squadOptions = squads.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    memberCount: s._count.members,
  }));

  // Prepare trainees list for attendance and group assignments (excluding admins)
  const defaultGroupName = squads.length > 0 ? squads[0].name : "General";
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
      room: getRoomForGroup(groupName),
      level: groupName.includes("0.5") ? 0.5 : groupName.includes("1") ? 1 : 0,
      cfHandle: u.cfHandle || u.email.split("@")[0],
      cfAvatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${u.id}`,
      cfRating: 1200,
      cfRank: "Newbie",
      isVerified: true,
      attendanceXp: 90,
      sheetsXp: 50,
      contestsXp: 40,
      dailyPuzzleXp: 15,
      learningHubXp: 15,
      totalXp: 210,
      sessionsAttended: 3,
      sheetsCompleted: 1,
      contestsJoined: 1,
      puzzlesSolved: 1,
      materialsChecked: 1,
    };
  });

  const customGroupsList = squads.map((s) => ({
    id: s.id,
    name: s.name,
    room: "Main Lab",
    description: s.description || "Training squad",
    targetLevel: 0,
  }));

  return (
    <div className="space-y-4 font-sans">
      {/* Sleek, Minimal Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-3">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            Community Settings
          </h1>
          <div className="flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
            <Badge variant="secondary" className="text-[11px] font-mono px-2 py-0.5">
              {totalUsers} Members ({totalTrainees} Trainees)
            </Badge>
            <Badge variant="outline" className="text-[11px] font-mono px-2 py-0.5">
              {totalGroups} Cohorts
            </Badge>
            <Badge variant="outline" className="text-[11px] font-mono px-2 py-0.5">
              {totalSheets} Sheets
            </Badge>
            <Badge variant="outline" className="text-[11px] font-mono px-2 py-0.5">
              {INITIAL_MASTER_MATERIALS.length} Topics
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <AdminSyncSolvesButton />

          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
            <Link href="/" className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Feed</span>
            </Link>
          </Button>

          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
            <Link href="/admin/attendance" className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Admin Attendance</span>
            </Link>
          </Button>

          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
            <Link href="/?tab=scoreboard" className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Scoreboard</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Easy-Manage Tabbed Workspace */}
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

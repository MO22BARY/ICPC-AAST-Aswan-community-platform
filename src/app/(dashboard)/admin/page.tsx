// src/app/(dashboard)/admin/page.tsx
import { prisma } from "@/lib/prisma";
import { AdminDashboardTabs } from "@/components/dashboard/AdminDashboardTabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Role } from "@prisma/client";
import { Users, ShieldCheck, GraduationCap, Building2, Trophy, Globe, FileSpreadsheet } from "lucide-react";
import Link from "next/link";
import {
  TraineeMasterRecord,
  INITIAL_MASTER_TRAINEES,
  INITIAL_TRAINING_GROUPS,
  getRoomForGroup,
} from "@/lib/master-plan-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Community Settings & Admin Hub | ICPC AAST Aswan",
  description: "Unified management for ICPC AAST Aswan: announcements, member directory, attendance & XP, cohorts, and curriculum sheets.",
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
  const totalAdmins = users.filter((u) => u.role === Role.ADMIN).length;
  const totalGroups = squads.length;
  const totalSheets = sheets.length;

  const squadOptions = squads.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    memberCount: s._count.members,
  }));

  // Prepare trainees list for attendance and group assignments
  const dbTrainees: TraineeMasterRecord[] = users.map((u) => {
    const groupName = u.squad?.name || "Beginners (Level 0)";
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

  // Combine real database trainees with master trainees for comprehensive cohort
  const combinedTrainees = [
    ...dbTrainees,
    ...INITIAL_MASTER_TRAINEES.filter((mt) => !dbTrainees.some((dt) => dt.id === mt.id)),
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 dark:border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
              Community Settings &amp; Admin Hub
            </h1>
            <Badge variant="outline" className="text-xs font-mono border-primary/30 text-primary bg-primary/5">
              Admin Control Center
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Unified management for ICPC AAST Aswan: announcements, trainees &amp; members, cohorts &amp; labs, live session attendance, and problem sheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="outline" className="text-xs">
            <Link href="/" className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Platform Feed</span>
            </Link>
          </Button>

          <Button asChild size="sm" variant="outline" className="text-xs">
            <Link href="/?tab=scoreboard" className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Scoreboard</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="shadow-xs bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 pt-3 px-4">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Total Members
            </CardTitle>
            <Users className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" />
          </CardHeader>
          <CardContent className="pb-3 px-4">
            <p className="text-2xl font-bold font-mono text-gray-900 dark:text-gray-100">{totalUsers}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Registered accounts</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 pt-3 px-4">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Active Trainees
            </CardTitle>
            <GraduationCap className="h-3.5 w-3.5 text-emerald-500" />
          </CardHeader>
          <CardContent className="pb-3 px-4">
            <p className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {totalTrainees}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Enrolled in training</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 pt-3 px-4">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Administrators
            </CardTitle>
            <ShieldCheck className="h-3.5 w-3.5 text-sky-500" />
          </CardHeader>
          <CardContent className="pb-3 px-4">
            <p className="text-2xl font-bold font-mono text-sky-600 dark:text-sky-400">
              {totalAdmins}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Managing staff</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 pt-3 px-4">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Cohorts &amp; Labs
            </CardTitle>
            <Building2 className="h-3.5 w-3.5 text-amber-500" />
          </CardHeader>
          <CardContent className="pb-3 px-4">
            <p className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
              {totalGroups}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Physical training rooms</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 pt-3 px-4">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Problem Sheets
            </CardTitle>
            <FileSpreadsheet className="h-3.5 w-3.5 text-purple-500" />
          </CardHeader>
          <CardContent className="pb-3 px-4">
            <p className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400">
              {totalSheets}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Curriculum problem sets</p>
          </CardContent>
        </Card>
      </div>

      {/* Admin Interactive Tabs (Announcements, Members, Cohorts & Labs, Attendance XP, Curriculum Sheets, System Config) */}
      <AdminDashboardTabs
        users={users}
        squads={squads}
        squadOptions={squadOptions}
        trainees={combinedTrainees}
        groups={INITIAL_TRAINING_GROUPS}
        sheets={sheets}
      />
    </div>
  );
}

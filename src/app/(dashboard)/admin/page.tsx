// src/app/(dashboard)/admin/page.tsx
import { prisma } from "@/lib/prisma";
import { AdminDashboardTabs } from "@/components/dashboard/AdminDashboardTabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Role } from "@prisma/client";
import { Users, ShieldCheck, GraduationCap, Building2, Trophy } from "lucide-react";
import Link from "next/link";
import {
  TraineeMasterRecord,
  INITIAL_MASTER_TRAINEES,
  INITIAL_TRAINING_GROUPS,
} from "@/lib/master-plan-data";

export const metadata = {
  title: "Community Settings & Admin Hub | ICPC AAST Aswan",
  description: "Unified member management, live session attendance, training cohorts, and curriculum sheets.",
};

export default async function AdminCommunitySettingsPage() {
  const [users, squads] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        squadId: true,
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
  ]);

  const totalUsers = users.length;
  const totalTrainees = users.filter((u) => u.role === Role.TRAINEE).length;
  const totalAdmins = users.filter((u) => u.role === Role.ADMIN).length;
  const totalGroups = squads.length;

  const squadOptions = squads.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    memberCount: s._count.members,
  }));

  // Room mapping for standard community levels
  const getRoomForGroup = (groupName: string) => {
    if (groupName.includes("Beginner") || groupName.includes("Level 0")) return "Room 101 (Lab A)";
    if (groupName.includes("0.5") || groupName.includes("Accelerated")) return "Room 102 (Lab B)";
    if (groupName.includes("Intermediate") || groupName.includes("Level 1")) return "Room 201 (Lab C)";
    return "ICPC Training Lab";
  };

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
      cfHandle: u.email.split("@")[0],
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
    <div className="space-y-8 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Community Settings &amp; Admin Hub</h1>
            <Badge variant="outline" className="text-xs font-mono border-primary/30 text-primary">
              Admin Control Center
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Unified management for ICPC AAST Aswan: members, session attendance &amp; XP, training groups, and problem sheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild size="sm" variant="outline">
            <Link href="/scoreboard" className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Scoreboard</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Community Members
            </CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono">{totalUsers}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Registered on platform</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Active Trainees
            </CardTitle>
            <GraduationCap className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {totalTrainees}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">Enrolled in training</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Administrators
            </CardTitle>
            <ShieldCheck className="h-4 w-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono text-sky-600 dark:text-sky-400">
              {totalAdmins}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">Managing the community</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Training Groups &amp; Labs
            </CardTitle>
            <Building2 className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
              {totalGroups}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">Active community levels</p>
          </CardContent>
        </Card>
      </div>

      {/* Admin Interactive Tabs (Members & Groups, Session Attendance XP, Curriculum Sheets) */}
      <AdminDashboardTabs
        users={users}
        squads={squads}
        squadOptions={squadOptions}
        trainees={combinedTrainees}
        groups={INITIAL_TRAINING_GROUPS}
        getRoomForGroup={getRoomForGroup}
      />
    </div>
  );
}

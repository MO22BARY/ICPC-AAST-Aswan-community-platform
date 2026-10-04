// src/app/(dashboard)/admin/page.tsx
import { prisma } from "@/lib/prisma";
import { UsersTable } from "@/components/dashboard/UsersTable";
import { CreateSquadForm } from "@/components/dashboard/CreateSquadForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Role } from "@prisma/client";
import { Users, ShieldCheck, GraduationCap, Building2, Trophy, Plus, MapPin } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Community Settings | ICPC AAST Aswan Admin",
  description: "Unified user and group management for ICPC AAST Aswan",
};

export default async function AdminCommunitySettingsPage() {
  const [users, squads, mentors] = await Promise.all([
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
        mentor: { select: { id: true, name: true } },
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.user.findMany({
      where: { role: Role.MENTOR },
      select: { id: true, name: true },
    }),
  ]);

  const totalUsers = users.length;
  const totalTrainees = users.filter((u) => u.role === Role.TRAINEE).length;
  const totalMentors = users.filter((u) => u.role === Role.MENTOR).length;
  const totalGroups = squads.length;

  const squadOptions = squads.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    mentorName: s.mentor.name,
    memberCount: s._count.members,
  }));

  // Room mapping for standard community levels
  const getRoomForGroup = (groupName: string) => {
    if (groupName.includes("Beginner") || groupName.includes("Level 0")) return "Room 101 (Lab A)";
    if (groupName.includes("0.5") || groupName.includes("Accelerated")) return "Room 102 (Lab B)";
    if (groupName.includes("Intermediate") || groupName.includes("Level 1")) return "Room 201 (Lab C)";
    return "ICPC Training Lab";
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Community Settings</h1>
            <Badge variant="outline" className="text-xs font-mono border-primary/30 text-primary">
              Admin Control Center
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Manage all community members, roles, and training group assignments in one straightforward place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <CreateSquadForm mentors={mentors} />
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
              Mentors & Coaches
            </CardTitle>
            <ShieldCheck className="h-4 w-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono text-sky-600 dark:text-sky-400">
              {totalMentors}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">Leading labs & sessions</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Training Groups & Labs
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

      {/* Section 1: Training Groups & Labs */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Active Training Groups</h2>
            <p className="text-xs text-muted-foreground">
              Community groups structured across the 3 training rooms.
            </p>
          </div>
          <CreateSquadForm mentors={mentors} />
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
                    <span>Mentor: {squad.mentor.name}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Section 2: User Management & Group Assignments */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Community Members & Group Assignments</h2>
          <p className="text-xs text-muted-foreground">
            View all registered users, adjust system roles, and assign trainees directly to their training groups.
          </p>
        </div>

        <UsersTable initialUsers={users} squads={squadOptions} />
      </div>
    </div>
  );
}

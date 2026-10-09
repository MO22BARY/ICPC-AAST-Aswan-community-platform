// src/app/(dashboard)/admin/attendance/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { InstructorAttendance } from "@/components/master-plan/InstructorAttendance";
import { TraineeMasterRecord, TrainingGroup } from "@/lib/master-plan-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Globe, Settings, Users } from "lucide-react";

export const metadata = {
  title: "Admin Attendance Panel | ICPC AAST Aswan",
  description: "Official Admin Attendance & Active Participation Manager for instructors.",
};

function getRoomForGroup(groupName: string): string {
  if (groupName.includes("0.5") || groupName.toLowerCase().includes("accelerated")) {
    return "Room 102 (Lab B)";
  }
  if (groupName.includes("1") || groupName.toLowerCase().includes("intermediate")) {
    return "Room 201 (Lab C)";
  }
  return "Room 101 (Lab A)";
}

export default async function AdminAttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    redirect("/login");
  }

  const [users, squads] = await Promise.all([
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
  ]);

  const totalTrainees = users.filter((u) => u.role === Role.TRAINEE).length;
  const totalGroups = squads.length;

  const defaultGroupName = squads.length > 0 ? squads[0].name : "Level 1";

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
        currentStreak: 2,
        lastActive: "Today",
      };
    });

  const customGroupsList: TrainingGroup[] = squads.map((s) => ({
    id: s.id,
    name: s.name,
    room: getRoomForGroup(s.name),
    instructor: "Staff Instructor",
    description: s.description || "Training squad",
    level: 0,
  }));

  return (
    <div className="space-y-4 font-sans">
      {/* Admin Panel Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-zinc-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
              Admin Panel
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
              Attendance &amp; Participation Manager
            </h1>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
            <Badge variant="secondary" className="text-[11px] font-mono px-2 py-0.5">
              <Users className="w-3 h-3 mr-1 text-blue-600" />
              {totalTrainees} Trainees
            </Badge>
            <Badge variant="outline" className="text-[11px] font-mono px-2 py-0.5">
              {totalGroups} Active Cohorts
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
            <Link href="/admin" className="flex items-center gap-1.5">
              <Settings className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Community Settings</span>
            </Link>
          </Button>

          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
            <Link href="/" className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Feed</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Official English Attendance Component */}
      <InstructorAttendance trainees={dbTrainees} groups={customGroupsList} />
    </div>
  );
}

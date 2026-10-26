// src/app/(dashboard)/admin/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminDashboardTabs } from "@/components/dashboard/AdminDashboardTabs";
import { AdminSyncSolvesButton } from "@/components/dashboard/AdminSyncSolvesButton";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/data-display/stat-card";
import { isTrainee, canManage, isStaff, roleHome, STAFF_ROLES } from "@/lib/roles";
import { isFounder } from "@/lib/founder";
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
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const [users, squads, sheets, rooms, bucketsByUser, viewer] = await Promise.all([
    getAllUsers(),
    getAllSquads(),
    getAllSheets(),
    prisma.trainingRoom.findMany({
      select: { assignedGroupId: true, name: true, roomNumber: true },
    }),
    getXpBucketsByUser(),
    // Community roles hang on the founder's username and the tabs on the viewer's
    // role, neither of which the session token is trusted for here.
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, role: true },
    }),
  ]);

  // The middleware only sees the role baked into the session cookie, which a
  // demoted staff member keeps until he signs in again. Gate the page on the row.
  if (!viewer || !STAFF_ROLES.includes(viewer.role)) redirect(roleHome(viewer?.role));

  const role = viewer.role;
  const canManageRoles = isFounder(viewer.username);

  const totalTrainees = users.filter((u) => isTrainee(u)).length;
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

  // Everyone who trains here: the TRAINEE role plus staff the owner put in a
  // training group, so the rosters below match the standings and attendance.
  const dbTrainees: TraineeMasterRecord[] = users
    .filter((u) => isTrainee(u))
    .map((u) => {
    const groupName = u.squad?.name || "Unassigned";
    const buckets = bucketsByUser.get(u.id);
    return {
      id: u.id,
      username: u.username,
      name: u.name,
      email: u.email,
      image: u.image,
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
      <div className="flex flex-col gap-5 border-b border-gray-200 pb-5 dark:border-zinc-800 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            Community settings
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage the essentials your community sees every day.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* The solve sweep moves sheet XP, so it sits with the sheets tool. */}
          {canManage(role, "sheets") && <AdminSyncSolvesButton />}

          <Button asChild size="sm" variant="outline" className="h-9 text-xs">
            <Link href="/" className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Feed</span>
            </Link>
          </Button>

          {canManage(role, "attendance") && (
            <Button asChild size="sm" variant="outline" className="h-9 text-xs">
              <Link href="/admin/attendance" className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Attendance</span>
              </Link>
            </Button>
          )}

          <Button asChild size="sm" variant="outline" className="h-9 text-xs">
            <Link href="/?tab=scoreboard" className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Scoreboard</span>
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard accent="sky" icon={Users} label="Trainees" value={totalTrainees} className="p-3" />
        <StatCard accent="teal" icon={Layers} label="Groups" value={totalGroups} className="p-3" />
        <StatCard accent="amber" icon={FileText} label="Sheets" value={totalSheets} className="p-3" />
      </div>

      <AdminDashboardTabs
        role={role}
        currentUserId={session.user.id}
        users={users}
        squads={squads}
        squadOptions={squadOptions}
        trainees={dbTrainees}
        groups={customGroupsList}
        sheets={sheets}
        // Only staff hold a community role; a trainee's word is "Trainee".
        communityRoles={users.filter((u) => isStaff(u.role))}
        canManageRoles={canManageRoles}
      />
    </div>
  );
}

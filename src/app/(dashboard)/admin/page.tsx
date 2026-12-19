// src/app/(dashboard)/admin/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminDashboardTabs } from "@/components/dashboard/AdminDashboardTabs";
import { AdminSyncSolvesButton } from "@/components/dashboard/AdminSyncSolvesButton";
import { isTrainee, canManage, isStaff, roleHome, STAFF_ROLES } from "@/lib/roles";
import { isFounder } from "@/lib/founder";
import { Users, Layers, FileText } from "lucide-react";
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
      cfRating: u.cfRating ?? null,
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
    <div className="space-y-5 font-sans">
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100 sm:text-2xl">
              Community settings
            </h1>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50/80 px-2.5 py-0.5 font-semibold text-sky-700 dark:border-sky-400/30 dark:bg-sky-950/40 dark:text-sky-300">
                <Users className="h-3 w-3" aria-hidden="true" />
                {totalTrainees} trainees
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50/80 px-2.5 py-0.5 font-semibold text-teal-700 dark:border-teal-400/30 dark:bg-teal-950/40 dark:text-teal-300">
                <Layers className="h-3 w-3" aria-hidden="true" />
                {totalGroups} groups
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/80 px-2.5 py-0.5 font-semibold text-amber-700 dark:border-amber-400/30 dark:bg-amber-950/40 dark:text-amber-300">
                <FileText className="h-3 w-3" aria-hidden="true" />
                {totalSheets} sheets
              </span>
            </div>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Organize announcements, training content, operations, and member access from one place.
          </p>
        </div>

        {/* The solve sweep moves sheet XP, so it stays pinned as the primary action. */}
        {canManage(role, "sheets") && (
          <div className="shrink-0">
            <AdminSyncSolvesButton />
          </div>
        )}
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

// src/app/(dashboard)/admin/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminDashboardTabs } from "@/components/dashboard/AdminDashboardTabs";
import { AdminSyncSolvesButton } from "@/components/dashboard/AdminSyncSolvesButton";
import { isTrainee, canManage, isStaff, roleHome, STAFF_ROLES } from "@/lib/roles";
import { isFounder } from "@/lib/founder";
import {
  TraineeMasterRecord,
} from "@/lib/master-plan-data";

import { getAllUsers } from "@/lib/services/userService";
import { getAllSquads } from "@/lib/services/squadService";
import { getAllSheets } from "@/lib/services/sheetService";
import { getXpBucketsByUser } from "@/lib/services/xpService";
import { deriveSquadLevel } from "@/lib/squad-level";
import { pageTitle } from "@/config/community";

export const dynamic = "force-dynamic";

export const metadata = {
  title: pageTitle("Community Settings"),
  description: "Simple, easy management for announcements, training rooms, groups, and sheets.",
};

export default async function AdminCommunitySettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const [accounts, squads, sheets, rooms, bucketsByUser, viewer] = await Promise.all([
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
  // Contact details stay with admins, as in /api/users: what a page is given reaches the browser.
  const users = canManage(role, "staff") ? accounts : accounts.map((account) => ({ ...account, email: "" }));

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

  return (
    <div className="space-y-5 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="scenery-heading text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
          Community settings
        </h1>
        {/* The solve sweep moves sheet XP, so it stays in reach of every section. */}
        {canManage(role, "sheets") && <AdminSyncSolvesButton />}
      </div>

      <AdminDashboardTabs
        role={role}
        currentUserId={session.user.id}
        users={users}
        squadOptions={squadOptions}
        trainees={dbTrainees}
        sheets={sheets}
        // Only staff hold a community role; a trainee's word is "Trainee".
        communityRoles={users.filter((u) => isStaff(u.role))}
        canManageRoles={canManageRoles}
      />
    </div>
  );
}

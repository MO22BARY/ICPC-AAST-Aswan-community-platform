// src/app/(dashboard)/admin/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminDashboardTabs } from "@/components/dashboard/AdminDashboardTabs";
import { AdminSyncSolvesButton } from "@/components/dashboard/AdminSyncSolvesButton";
import { LastSyncNote } from "@/components/dashboard/LastSyncNote";
import { readLastSync } from "@/lib/last-sync";
import { isTrainee, canManage, isStaff, roleHome, STAFF_ROLES } from "@/lib/roles";
import { isFounder } from "@/lib/founder";
import {
  TraineeMasterRecord,
} from "@/lib/master-plan-data";

import { getAllUsers } from "@/lib/services/userService";
import { getAllSheets } from "@/lib/services/sheetService";
import { getWinterCampStartDate } from "@/lib/season";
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

  const [accounts, squads, sheets, viewer, lastSync, campStartsOn] = await Promise.all([
    getAllUsers(),
    prisma.squad.findMany({
      select: { id: true, name: true, description: true },
      orderBy: { createdAt: "asc" },
    }),
    getAllSheets(),
    // Community roles hang on the founder's username and the tabs on the viewer's
    // role, neither of which the session token is trusted for here.
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, role: true },
    }),
    readLastSync(),
    getWinterCampStartDate(),
  ]);

  // The middleware only sees the role baked into the session cookie, which a
  // demoted staff member keeps until he signs in again. Gate the page on the row.
  if (!viewer || !STAFF_ROLES.includes(viewer.role)) redirect(roleHome(viewer?.role));

  const role = viewer.role;
  const canManageRoles = isFounder(viewer.username);
  // Contact details stay with admins, as in /api/users: what a page is given reaches the browser.
  const users = canManage(role, "staff") ? accounts : accounts.map((account) => ({ ...account, email: "" }));

  // Everyone who trains here: the TRAINEE role plus staff the owner put in a
  // training group, so the rosters below match the standings and attendance.
  const dbTrainees: TraineeMasterRecord[] = users
    .filter((u) => isTrainee(u))
    .map((u) => ({
      id: u.id,
      username: u.username,
      name: u.name,
      image: u.image,
      group: u.squad?.name || "Unassigned",
      level: deriveSquadLevel(u.squad?.name),
      cfHandle: u.cfHandle || "",
      cfAvatar: u.cfAvatar || "",
      cfRating: u.cfRating,
      titleColor: u.titleColor,
      totalXp: u.totalXp,
    }))
    // By name, the order somebody looks a person up in.
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-5 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="scenery-heading text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
          Community settings
        </h1>
        {/* The solve sweep moves sheet XP, so it stays in reach of every section. */}
        {canManage(role, "sheets") && <AdminSyncSolvesButton />}
      </div>
      {canManage(role, "sheets") && lastSync && <LastSyncNote sync={lastSync} />}

      <AdminDashboardTabs
        role={role}
        currentUserId={session.user.id}
        users={users}
        squadOptions={squads}
        trainees={dbTrainees}
        sheets={sheets}
        campStartsOn={campStartsOn}
        // Only staff hold a community role; a trainee's word is "Trainee".
        communityRoles={users.filter((u) => isStaff(u.role))}
        canManageRoles={canManageRoles}
      />
    </div>
  );
}

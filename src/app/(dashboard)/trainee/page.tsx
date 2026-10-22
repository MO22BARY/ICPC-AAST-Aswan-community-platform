// src/app/(dashboard)/trainee/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { TraineeDashboardClient } from "@/components/dashboard/TraineeDashboardClient";
import { TraineeProfile } from "@/components/dashboard/TraineeProfile";
import { getTraineeDashboardData } from "@/lib/services/userService";
import { deriveSquadLevel, levelBadgeLabel } from "@/lib/squad-level";
import {
  activityBySolveDay,
  communityRank,
  formatCairoDay,
  memberSince,
} from "@/lib/profile-fields";

export const dynamic = "force-dynamic";

export default async function TraineeDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const userId = session.user.id;

  const { user, handle, solves, allUsers } = await getTraineeDashboardData(userId);
  if (!user) redirect("/login");

  const groupName = user.squad?.name || "Unassigned";
  const traineeLevel = deriveSquadLevel(user.squad?.name);

  return (
    <div className="space-y-6 font-sans">
      <TraineeProfile
        username={user.username}
        fullName={user.name}
        canEdit
        avatarUrl={user.image}
        coverUrl={user.coverImage}
        cfHandle={handle?.handle ?? null}
        cfRating={handle?.currentRating ?? null}
        cfAvatar={user.cfAvatar}
        lastSyncedAt={handle?.lastSyncedAt ? formatCairoDay(handle.lastSyncedAt) : null}
        totalXp={user.totalXp}
        // Ranking is strictly by XP among trainees, matching the public standings.
        communityRank={communityRank(allUsers, userId)}
        solvesCount={solves.length}
        groupName={groupName}
        levelLabel={traineeLevel === null ? null : levelBadgeLabel(traineeLevel)}
        memberSince={memberSince(user.createdAt)}
      />

      {/* Trainee Interactive Workspace Tabs (Solve Activity, Learning Hub) */}
      <TraineeDashboardClient
        activityByDate={activityBySolveDay(solves)}
        recentSolves={solves}
        initialTab="sheets"
        currentLevel={traineeLevel}
        groupName={groupName}
      />
    </div>
  );
}

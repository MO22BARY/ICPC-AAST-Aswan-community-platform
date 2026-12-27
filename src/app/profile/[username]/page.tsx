// src/app/profile/[username]/page.tsx
import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma, sameText } from "@/lib/prisma";
import { CfPage } from "@/components/layout/cf-page";
import { TraineeProfile } from "@/components/dashboard/TraineeProfile";
import { ConsistencyHeatmap } from "@/components/dashboard/ConsistencyHeatmap";
import { SectionHeader } from "@/components/layout/section-header";
import { TrendingUp } from "lucide-react";
import { getTraineeDashboardData } from "@/lib/services/userService";
import { isTrainee } from "@/lib/roles";
import { deriveSquadLevel, levelBadgeLabel } from "@/lib/squad-level";
import {
  activityBySolveDay,
  communityRank,
  formatCairoDay,
  memberSince,
} from "@/lib/profile-fields";
import { computeAchievementBadges, computeSolveStreak } from "@/lib/achievements";
import { COMMUNITY, pageTitle } from "@/config/community";

export const dynamic = "force-dynamic";

interface PublicProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata(props: PublicProfilePageProps): Promise<Metadata> {
  const params = await props.params;
  const user = await prisma.user.findFirst({
    where: { username: sameText(params.username) },
    select: { name: true, username: true },
  });
  if (!user) return {};
  return {
    title: pageTitle(`${user.name} (@${user.username})`),
    description: `${user.name}'s ${COMMUNITY.name} training profile — Codeforces handle, XP and solved problems.`,
    // Members joined to train, not to be found by name on Google.
    robots: { index: false },
  };
}

export default async function PublicProfilePage(props: PublicProfilePageProps) {
  const params = await props.params;
  const account = await prisma.user.findFirst({
    where: { username: sameText(params.username) },
    select: { id: true },
  });
  if (!account) notFound();

  const [dashboardData, viewer] = await Promise.all([
    getTraineeDashboardData(account.id),
    getServerSession(authOptions),
  ]);
  const {
    user,
    handle,
    solves,
    allUsers,
    attendedSessions,
    completedSheets,
    puzzlesSolved,
    duelWins,
    achievementTimestamps,
  } = dashboardData;
  if (!user) notFound();

  // Only the owner gets the editing controls; the card itself is what everyone sees.
  const isOwner = viewer?.user.id === user.id;
  const groupName = user.squad?.name || "Unassigned";
  const level = deriveSquadLevel(user.squad?.name);
  const trainsHere = isTrainee(user);
  const rank = communityRank(allUsers, user.id);
  const streak = computeSolveStreak(solves);
  const badges = computeAchievementBadges({
    solves,
    streak,
    isHandleVerified: user.isVerified,
    attendedSessions,
    completedSheets,
    puzzlesSolved,
    communityRank: rank,
    duelWins,
    timestamps: achievementTimestamps,
  });

  return (
    <CfPage>
      <div className="space-y-6 font-sans">
        <TraineeProfile
          username={user.username}
          fullName={user.name}
          canEdit={isOwner}
          isTrainee={trainsHere}
          communityTitle={user.communityTitle}
          titleColor={user.titleColor}
          avatarUrl={user.image}
          coverUrl={user.coverImage}
          cfHandle={handle?.handle ?? null}
          cfRating={handle?.currentRating ?? null}
          cfAvatar={user.cfAvatar}
          lastSyncedAt={handle?.lastSyncedAt ? formatCairoDay(handle.lastSyncedAt) : null}
          totalXp={user.totalXp}
          communityRank={rank}
          solvesCount={solves.length}
          groupName={groupName}
          levelLabel={level === null ? null : levelBadgeLabel(level)}
          memberSince={memberSince(user.createdAt)}
          streak={streak}
          duelRating={user.duelRating}
          duelMaxRating={user.duelMaxRating}
          badges={badges}
        />

        {/* The solve record is public too, so a visitor sees the same activity
         *  chart the trainee sees under their own "Solve activity" tab. An
         *  account that trains in no group has no training record to show. */}
        {trainsHere ? (
          <section className="space-y-3">
            <SectionHeader icon={TrendingUp} title="Solve activity" />
            <ConsistencyHeatmap
              activityByDate={activityBySolveDay(solves)}
              recentSolves={solves}
            />
          </section>
        ) : null}
      </div>
    </CfPage>
  );
}

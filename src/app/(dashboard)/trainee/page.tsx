// src/app/(dashboard)/trainee/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { TraineeDashboardClient, type DashboardTab } from "@/components/dashboard/TraineeDashboardClient";
import { TraineeProfile } from "@/components/dashboard/TraineeProfile";
import { getTraineeDashboardData } from "@/lib/services/userService";
import { roleLabel, STAFF_TOOLS, isStaff, isTrainee, toolsFor } from "@/lib/roles";
import { STAFF_TOOL_GLYPHS } from "@/components/layout/staff-tool-glyphs";
import { Button } from "@/components/ui/button";
import { deriveSquadLevel, levelBadgeLabel } from "@/lib/squad-level";
import {
  activityBySolveDay,
  communityRank,
  formatCairoDay,
  memberSince,
} from "@/lib/profile-fields";
import { computeAchievementCatalog, computeSolveStreak } from "@/lib/achievements";
import { pageTitle } from "@/config/community";

export const metadata = { title: pageTitle("Dashboard") };

export const dynamic = "force-dynamic";

export default async function TraineeDashboardPage({
  searchParams,
}: {
  searchParams?: { section?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const userId = session.user.id;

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
  } = await getTraineeDashboardData(userId);
  if (!user) redirect("/login");

  const groupName = user.squad?.name || "Unassigned";
  const traineeLevel = deriveSquadLevel(user.squad?.name);
  const trainsHere = isTrainee(user);
  const rank = communityRank(allUsers, userId);
  const streak = computeSolveStreak(solves);
  const badgeCatalog = computeAchievementCatalog({
    solves,
    streak,
    isHandleVerified: Boolean(user.isVerified || handle?.handle),
    attendedSessions,
    completedSheets,
    puzzlesSolved,
    communityRank: rank,
    duelWins,
    timestamps: achievementTimestamps,
  });
  const badges = badgeCatalog.filter((b) => b.earned);

  return (
    <div className="space-y-6 font-sans">
      <TraineeProfile
        username={user.username}
        fullName={user.name}
        canEdit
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
        // Ranking is strictly by XP among trainees, matching the public standings.
        communityRank={rank}
        solvesCount={solves.length}
        groupName={groupName}
        levelLabel={traineeLevel === null ? null : levelBadgeLabel(traineeLevel)}
        memberSince={memberSince(user.createdAt)}
        streak={streak}
        duelRating={user.duelRating}
        duelMaxRating={user.duelMaxRating}
        badges={badges}
        badgeCatalog={badgeCatalog}
      />

      {trainsHere ? (
        /* Trainee Interactive Workspace Tabs (Solve Activity, Learning Hub) */
        <TraineeDashboardClient
          activityByDate={activityBySolveDay(solves)}
          recentSolves={solves}
          initialTab={initialSection(searchParams?.section)}
          currentLevel={traineeLevel}
          groupName={groupName}
        />
      ) : null}

      {isStaff(user.role) ? <YourTools role={user.role} /> : null}
    </div>
  );
}

/** A bell notification names the section it opened: /trainee?section=learning. */
function initialSection(section?: string): DashboardTab {
  return section === "learning" || section === "activity" ? section : "sheets";
}

/**
 * The staff dashboard names the sections its role can open — the same words and
 * pictures the community settings tabs use. A trainee holds no staff tool, so he
 * gets no card: his sheets and solve activity are the tabs above.
 */
function YourTools({ role }: { role: string }) {
  const links = toolsFor(role).map((tool) => ({
    label: STAFF_TOOLS[tool].label,
    href: STAFF_TOOLS[tool].href,
    ...STAFF_TOOL_GLYPHS[tool],
  }));

  return (
    <section className="rounded border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
      <h2 className="text-sm font-bold tracking-tight text-gray-900 dark:text-gray-100">
        Your tools
      </h2>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        {roleLabel(role)} access — community settings opens on these sections.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {links.map(({ label, href, Icon, tone }) => (
          <Button key={href} asChild size="sm" variant="outline" className="h-9 text-xs">
            <Link href={href} className="flex items-center gap-1.5">
              <Icon className={`h-3.5 w-3.5 ${tone}`} />
              <span>{label}</span>
            </Link>
          </Button>
        ))}
      </div>
    </section>
  );
}

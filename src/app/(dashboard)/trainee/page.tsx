// src/app/(dashboard)/trainee/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { TraineeDashboardClient } from "@/components/dashboard/TraineeDashboardClient";
import { TraineeProfile } from "@/components/dashboard/TraineeProfile";
import { CampStatus } from "@/components/camp/CampStatus";
import { SetupSteps } from "@/components/dashboard/SetupSteps";
import { getTraineeDashboardData } from "@/lib/services/userService";
import { roleLabel, STAFF_TOOLS, isStaff, isTrainee, toolsFor } from "@/lib/roles";
import { STAFF_TOOL_GLYPHS } from "@/components/layout/staff-tool-glyphs";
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

export default async function TraineeDashboardPage() {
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
    isHandleVerified: user.isVerified,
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

      {trainsHere ? <CampStatus className="mb-0" full /> : null}

      {trainsHere ? (
        <SetupSteps
          hasName={user.name !== user.username}
          handleVerified={user.isVerified && handle !== null}
          hasGroup={user.squad !== null}
        />
      ) : null}

      {trainsHere ? (
        /* Trainee Interactive Workspace Tabs (Solve Activity, Learning Hub) */
        <TraineeDashboardClient
          userId={userId}
          activityByDate={activityBySolveDay(solves)}
          recentSolves={solves}
          currentLevel={traineeLevel}
          groupName={user.squad?.name}
        />
      ) : null}

      {isStaff(user.role) ? <YourTools role={user.role} /> : null}
    </div>
  );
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
        What your {roleLabel(role)} role opens in community settings.
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {links.map(({ label, href, Icon, tone }) => (
          <li key={href}>
            <Link
              href={href}
              className="cf-nav-tab group flex h-full items-center gap-2.5 rounded-lg border border-gray-200 bg-white p-2.5 text-xs font-semibold text-gray-800 transition-colors hover:border-sky-400 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-sky-500/60 dark:hover:bg-sky-950/40"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-gray-100 dark:bg-zinc-800">
                <Icon aria-hidden="true" className={`h-4 w-4 ${tone}`} />
              </span>
              <span className="min-w-0">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

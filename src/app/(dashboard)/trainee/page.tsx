// src/app/(dashboard)/trainee/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Settings2, Sparkles, Trophy } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { TraineeDashboardClient } from "@/components/dashboard/TraineeDashboardClient";
import { TraineeProfile } from "@/components/dashboard/TraineeProfile";
import { getTraineeDashboardData } from "@/lib/services/userService";
import { roleLabel, STAFF_TOOLS, isTrainee, toolsFor } from "@/lib/roles";
import { STAFF_TOOL_GLYPHS } from "@/components/layout/staff-tool-glyphs";
import { Button } from "@/components/ui/button";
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
  const trainsHere = isTrainee(user);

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
        communityRank={communityRank(allUsers, userId)}
        solvesCount={solves.length}
        groupName={groupName}
        levelLabel={traineeLevel === null ? null : levelBadgeLabel(traineeLevel)}
        memberSince={memberSince(user.createdAt)}
      />

      {trainsHere ? (
        /* Trainee Interactive Workspace Tabs (Solve Activity, Learning Hub) */
        <TraineeDashboardClient
          activityByDate={activityBySolveDay(solves)}
          recentSolves={solves}
          initialTab="sheets"
          currentLevel={traineeLevel}
          groupName={groupName}
        />
      ) : null}

      <YourTools role={user.role} trainsHere={trainsHere} />
    </div>
  );
}

// The pages a trainee plays on. His sheets, materials and solve activity are the
// tabs above, so the card only carries what lives somewhere else.
const TRAINEE_SURFACES = [
  { label: "Daily challenge", href: "/?tab=daily_puzzle", Icon: Sparkles, tone: "text-amber-500" },
  { label: "Scoreboard", href: "/?tab=scoreboard", Icon: Trophy, tone: "text-amber-500" },
  { label: "Settings", href: "/settings", Icon: Settings2, tone: "text-sky-600 dark:text-sky-400" },
];

/**
 * Every account's dashboard names the sections it can open — the same words and
 * pictures the community settings tabs use, and nothing the role cannot run.
 */
function YourTools({ role, trainsHere }: { role: string; trainsHere: boolean }) {
  const staffTools = toolsFor(role).map((tool) => ({
    label: STAFF_TOOLS[tool].label,
    href: STAFF_TOOLS[tool].href,
    ...STAFF_TOOL_GLYPHS[tool],
  }));
  const links = staffTools.length > 0 ? staffTools : TRAINEE_SURFACES;

  return (
    <section className="rounded border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
      <h2 className="text-sm font-bold tracking-tight text-gray-900 dark:text-gray-100">
        Your tools
      </h2>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        {staffTools.length > 0
          ? `${roleLabel(role)} access — community settings opens on these sections.`
          : trainsHere
            ? "Sheets, Materials and solve activity are the tabs above."
            : "Join a group to open your training sheets and solve activity."}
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

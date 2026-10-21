// src/app/(dashboard)/trainee/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TraineeDashboardClient } from "@/components/dashboard/TraineeDashboardClient";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/data-display/stat-card";
import { StatusPill } from "@/components/data-display/status-pill";
import Link from "next/link";
import { Link2, Trophy, Building2, UserCheck, Zap, CheckCircle2 } from "lucide-react";
import { getTraineeDashboardData } from "@/lib/services/userService";
import { deriveSquadLevel, levelBadgeLabel } from "@/lib/squad-level";
import { cairoDateString } from "@/lib/server-time";

export const dynamic = "force-dynamic";

export default async function TraineeDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const userId = session.user.id;

  const { user, handle, solves, allUsers } = await getTraineeDashboardData(userId);

  const solvesCount = solves.length;
  const totalXp = user?.totalXp ?? 0;

  // Compute ranking strictly by XP
  const sortedUsers = [...allUsers].sort((a, b) => (b.totalXp || 0) - (a.totalXp || 0));
  const userRankIndex = sortedUsers.findIndex((u) => u.id === userId);
  const communityRank = userRankIndex !== -1 ? userRankIndex + 1 : null;

  // Bucket on the same UTC+3 calendar the chart reads, not the browser's.
  const activityByDate: Record<string, number> = {};
  for (const s of solves) {
    const key = cairoDateString(s.solvedAt);
    activityByDate[key] = (activityByDate[key] ?? 0) + 1;
  }

  const groupName = user?.squad?.name || "Unassigned";
  const traineeLevel = deriveSquadLevel(user?.squad?.name);

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            Trainee Dashboard
          </h1>
          <p className="text-muted-foreground text-sm">
            Welcome back, {user?.name || "Trainee"}. Track your training sheets, lab attendance, and XP.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="outline" className="border-amber-300 dark:border-amber-700/60 hover:bg-amber-50 dark:hover:bg-amber-950/20">
            <Link href="/?tab=scoreboard" className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>{communityRank ? `Scoreboard (Rank #${communityRank})` : "Scoreboard"}</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Primary Stat Cards — Strictly XP & Solves, No CF rating */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Codeforces Handle"
          value={<span className="text-lg">{handle?.handle ?? "Not linked"}</span>}
          valueClassName="text-lg text-primary"
          action={
            !handle ? (
              <Button asChild size="sm" variant="link" className="h-auto p-0 text-xs text-sky-500">
                <Link href="/settings">
                  <Link2 className="mr-1 h-3 w-3" /> Link Handle
                </Link>
              </Button>
            ) : (
              <span className="mt-0 flex items-center gap-1 font-mono text-[11px] font-medium text-emerald-500">
                <UserCheck className="w-3.5 h-3.5" /> Connected &amp; Synced
              </span>
            )
          }
        />

        <StatCard
          label="Community XP"
          accent="amber"
          icon={Zap}
          labelTrailing={
            communityRank === null ? undefined : (
              <StatusPill color="amber" className="px-1.5 py-0.5 normal-case">
                RANK #{communityRank}
              </StatusPill>
            )
          }
          value={
            <span className="flex items-center gap-1.5 text-xl text-amber-600 dark:text-amber-400">
              <Zap className="h-5 w-5 fill-amber-500 text-amber-500" />
              {totalXp.toLocaleString()} XP
            </span>
          }
          hint="Calculated across sheets, attendance, and contests"
        />

        <StatCard
          label="Problems Solved"
          value={
            <span className="flex items-center gap-2 text-xl">
              {solvesCount}
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </span>
          }
          hint="On your level's sheets — synced or ticked by a coach"
        />

        <StatCard
          icon={Building2}
          label="Training Lab"
          value={<span className="text-base">{groupName}</span>}
          hint={
            <span className="flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-sky-500" />
              {traineeLevel === null ? "No cohort level set" : levelBadgeLabel(traineeLevel)}
            </span>
          }
        />
      </div>

      {/* Trainee Interactive Workspace Tabs (Solve Activity, Learning Hub) */}
      <TraineeDashboardClient
        activityByDate={activityByDate}
        recentSolves={solves}
        initialTab="sheets"
        currentLevel={traineeLevel}
        groupName={groupName}
      />
    </div>
  );
}

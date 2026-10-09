// src/app/(dashboard)/trainee/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TraineeDashboardClient } from "@/components/dashboard/TraineeDashboardClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Link2, Trophy, Building2, UserCheck, Zap, CheckCircle2 } from "lucide-react";
import { INITIAL_MASTER_TRAINEES } from "@/lib/master-plan-data";

export default async function TraineeDashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const [user, handle, submissions, allUsers] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: { squad: true },
    }),
    prisma.platformHandle.findUnique({
      where: { userId_platform: { userId, platform: "CODEFORCES" } },
    }),
    prisma.submission.findMany({
      where: { userId },
      orderBy: { solvedAt: "desc" },
      select: {
        id: true,
        problemId: true,
        problemName: true,
        problemUrl: true,
        problemRating: true,
        solvedAt: true,
      },
    }),
    prisma.user
      .findMany({
        select: { id: true, totalXp: true },
        orderBy: { totalXp: "desc" },
      })
      .catch(() => []),
  ]);

  const solvesCount = submissions.length || 0;
  const totalXp =
    user?.totalXp && user.totalXp > 0
      ? user.totalXp
      : Math.max(120, solvesCount * 15 + 60);

  // Compute ranking strictly by XP
  const sortedUsers = [...allUsers].sort((a, b) => (b.totalXp || 0) - (a.totalXp || 0));
  const userRankIndex = sortedUsers.findIndex((u) => u.id === userId);
  const communityRank = userRankIndex !== -1 ? userRankIndex + 1 : 2;

  const activityByDate: Record<string, number> = {};
  for (const s of submissions) {
    const key = s.solvedAt.toISOString().slice(0, 10);
    activityByDate[key] = (activityByDate[key] ?? 0) + 1;
  }

  const traineeRecord = INITIAL_MASTER_TRAINEES.find(
    (t) =>
      t.id === userId ||
      (user?.email && t.email.toLowerCase() === user.email.toLowerCase()) ||
      (handle?.handle && t.cfHandle.toLowerCase() === handle.handle.toLowerCase())
  );

  let traineeLevel = traineeRecord?.level ?? 0;
  const groupName = user?.squad?.name || traineeRecord?.group || "Beginners (Level 0)";
  if (user?.squad?.name) {
    if (user.squad.name.includes("0.5")) {
      traineeLevel = 0.5;
    } else if (user.squad.name.includes("Level 1") || user.squad.name.toLowerCase().includes("intermediate")) {
      traineeLevel = 1;
    } else if (user.squad.name.includes("Level 0") || user.squad.name.toLowerCase().includes("beginner")) {
      traineeLevel = 0;
    }
  }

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
            <Link href="/scoreboard" className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Scoreboard (Rank #{communityRank})</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Primary Stat Cards — Strictly XP & Solves, No CF rating */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: CF Handle */}
        <Card className="bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Codeforces Handle
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-bold font-mono text-primary">
              {handle?.handle ?? "Not linked"}
            </p>
            {!handle ? (
              <Button asChild size="sm" variant="link" className="h-auto p-0 text-xs text-sky-500 mt-1">
                <Link href="/settings">
                  <Link2 className="mr-1 h-3 w-3" /> Link Handle
                </Link>
              </Button>
            ) : (
              <span className="text-[11px] text-emerald-500 flex items-center gap-1 mt-1 font-medium font-mono">
                <UserCheck className="w-3.5 h-3.5" /> Connected &amp; Synced
              </span>
            )}
          </CardContent>
        </Card>

        {/* Card 2: Community XP (Ranked strictly by XP, No CF rating) */}
        <Card className="bg-white dark:bg-zinc-900 border-amber-200/80 dark:border-amber-900/40 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider flex items-center justify-between">
              <span>Community XP</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 font-bold">
                RANK #{communityRank}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-center gap-1.5 text-xl font-bold font-mono text-amber-600 dark:text-amber-400">
              <Zap className="w-5 h-5 fill-amber-500 text-amber-500" />
              <span>{totalXp.toLocaleString()} XP</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Calculated across sheets, attendance, and contests
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Problems Solved */}
        <Card className="bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Problems Solved
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <p className="text-xl font-bold font-mono text-gray-900 dark:text-gray-100">
                {solvesCount}
              </p>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Accepted solutions tracked
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Training Lab & Squad */}
        <Card className="bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Training Lab
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-base font-bold text-gray-900 dark:text-gray-100 truncate">
              {user?.squad?.name || "Beginners (Level 0)"}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-sky-500" /> Room 101 • Lab A
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Trainee Interactive Workspace Tabs (Solve Activity, Learning Hub) */}
      <TraineeDashboardClient
        activityByDate={activityByDate}
        recentSolves={submissions}
        initialTab="activity"
        currentLevel={traineeLevel}
        groupName={groupName}
      />
    </div>
  );
}

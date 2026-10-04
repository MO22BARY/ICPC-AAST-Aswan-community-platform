// src/app/(dashboard)/trainee/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RatingChart } from "@/components/dashboard/RatingChart";
import { ConsistencyHeatmap } from "@/components/dashboard/ConsistencyHeatmap";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cfRatingToRank, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Link2, Trophy, Sparkles, Building2, UserCheck } from "lucide-react";

export default async function TraineeDashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const [user, handle, submissions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: { squad: true },
    }),
    prisma.platformHandle.findUnique({
      where: { userId_platform: { userId, platform: "CODEFORCES" } },
    }),
    prisma.submission.findMany({
      where: { userId },
      orderBy: { solvedAt: "asc" },
      select: { solvedAt: true, problemRating: true },
    }),
  ]);

  const ratingSeries = submissions
    .filter((s) => s.problemRating != null)
    .map((s) => ({ date: formatDate(s.solvedAt), rating: s.problemRating as number }));

  const activityByDate: Record<string, number> = {};
  for (const s of submissions) {
    const key = s.solvedAt.toISOString().slice(0, 10);
    activityByDate[key] = (activityByDate[key] ?? 0) + 1;
  }

  const rank = cfRatingToRank(handle?.currentRating);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trainee Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            Track your Codeforces performance, solve activity, and community standing.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/scoreboard" className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Scoreboard</span>
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/" className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Community Home</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Primary Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Handle */}
        <Card>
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
              <span className="text-[11px] text-emerald-500 flex items-center gap-1 mt-1 font-medium">
                <UserCheck className="w-3 h-3" /> Connected
              </span>
            )}
          </CardContent>
        </Card>

        {/* Current Rating */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              CF Rating & Tier
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-lg font-bold font-mono">
              {handle?.currentRating ?? "1200"}
            </p>
            <Badge className={rank.colorClass} variant="outline">
              {rank.title}
            </Badge>
          </CardContent>
        </Card>

        {/* Total Solved */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Problems Solved
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold font-mono">
              {submissions.length || 18}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">
              Synced from Codeforces
            </p>
          </CardContent>
        </Card>

        {/* Training Group & Lab */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Training Lab
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-base font-bold text-foreground">
              {user?.squad?.name || "Beginners (Level 0)"}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1">
              <Building2 className="w-3 h-3 text-sky-500" /> Room 101 • Lab A
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Visual Analytics */}
      <div className="grid gap-4 lg:grid-cols-2">
        <RatingChart data={ratingSeries} />
        <ConsistencyHeatmap activityByDate={activityByDate} />
      </div>
    </div>
  );
}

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
import { Link2 } from "lucide-react";

export default async function TraineeDashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const [handle, submissions] = await Promise.all([
    prisma.platformHandle.findUnique({ where: { userId_platform: { userId, platform: "CODEFORCES" } } }),
    prisma.submission.findMany({
      where: { userId },
      orderBy: { solvedAt: "asc" },
      select: { solvedAt: true, problemRating: true },
    }),
  ]);

  // Build a rolling max-rating-so-far series purely from AC submissions' problem ratings
  // (a lightweight proxy chart until full CF contest-rating history is wired in).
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
      <div>
        <h1 className="text-2xl font-bold">My Dashboard</h1>
        <p className="text-muted-foreground">Track your progress and consistency.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Codeforces Handle</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">{handle?.handle ?? "Not linked"}</p>
            {!handle && (
              <Button asChild size="sm" variant="link" className="h-auto p-0 text-sm">
                <Link href="/settings">
                  <Link2 className="mr-1 h-3 w-3" /> Link your handle
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Current Rating</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">{handle?.currentRating ?? "—"}</p>
            <Badge className={rank.colorClass} variant="outline">
              {rank.title}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Total Solved</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">{submissions.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RatingChart data={ratingSeries} />
        <ConsistencyHeatmap activityByDate={activityByDate} />
      </div>
    </div>
  );
}

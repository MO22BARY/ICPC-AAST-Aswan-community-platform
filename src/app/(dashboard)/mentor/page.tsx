// src/app/(dashboard)/mentor/page.tsx
import { getServerSession } from "next-auth";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cfRatingToRank } from "@/lib/utils";
import { Trophy, Users, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function MentorDashboardPage() {
  const session = await getServerSession(authOptions);
  const mentorId = session!.user.id;

  const squads = await prisma.squad.findMany({
    where: { mentorId },
    include: {
      members: {
        include: {
          platformHandles: { where: { platform: "CODEFORCES" } },
          _count: { select: { submissions: true } },
        },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Mentor Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            Monitor your training group&apos;s progress, Codeforces ratings, and solve activity.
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
              <Building2 className="w-3.5 h-3.5" />
              <span>Community Home</span>
            </Link>
          </Button>
        </div>
      </div>

      {squads.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            You haven&apos;t been assigned a specific training group yet. You can still view all trainees on the{" "}
            <Link href="/scoreboard" className="text-sky-500 underline font-medium">
              Community Scoreboard
            </Link>
            .
          </CardContent>
        </Card>
      )}

      {squads.map((squad) => (
        <Card key={squad.id}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-lg">{squad.name}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {squad.members.length} trainees enrolled
              </p>
            </div>
            <Badge variant="secondary" className="font-mono text-xs">
              Active Group
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {squad.members.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No trainees currently assigned to this group.
              </p>
            )}
            {squad.members.map((member) => {
              const cfHandle = member.platformHandles[0];
              const rank = cfRatingToRank(cfHandle?.currentRating);
              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between rounded-md border p-3 bg-card"
                >
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarFallback>{member.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-sm">{member.name}</p>
                      <p className="text-xs font-mono text-muted-foreground">
                        {cfHandle?.handle ?? "No CF handle linked"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Badge variant="secondary" className="font-mono text-xs">
                      {member._count.submissions} solved
                    </Badge>
                    <Badge className={rank.colorClass} variant="outline">
                      {cfHandle?.currentRating ? `${cfHandle.currentRating} ${rank.title}` : rank.title}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

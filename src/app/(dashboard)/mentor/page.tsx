// src/app/(dashboard)/mentor/page.tsx
import { getServerSession } from "next-auth";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cfRatingToRank } from "@/lib/utils";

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
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">My Squad{squads.length > 1 ? "s" : ""}</h1>
        <p className="text-muted-foreground">Monitor your trainees&apos; progress and consistency.</p>
      </div>

      {squads.length === 0 && (
        <p className="text-sm text-muted-foreground">You haven&apos;t been assigned a squad yet.</p>
      )}

      {squads.map((squad) => (
        <Card key={squad.id}>
          <CardHeader>
            <CardTitle>{squad.name}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {squad.members.length === 0 && (
              <p className="text-sm text-muted-foreground">No trainees assigned to this squad yet.</p>
            )}
            {squad.members.map((member) => {
              const cfHandle = member.platformHandles[0];
              const rank = cfRatingToRank(cfHandle?.currentRating);
              return (
                <Link
                  key={member.id}
                  href={`/mentor/squad/${squad.id}`}
                  className="flex items-center justify-between rounded-md border p-3 transition-colors hover:bg-accent"
                >
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarFallback>{member.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{member.name}</p>
                      <p className="text-xs text-muted-foreground">{cfHandle?.handle ?? "No CF handle linked"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary">{member._count.submissions} solved</Badge>
                    <Badge className={rank.colorClass} variant="outline">
                      {rank.title}
                    </Badge>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

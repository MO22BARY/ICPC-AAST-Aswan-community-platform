// src/app/(dashboard)/mentor/squad/[squadId]/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConsistencyHeatmap } from "@/components/dashboard/ConsistencyHeatmap";
import { cfRatingToRank } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export default async function SquadDetailPage({ params }: { params: { squadId: string } }) {
  const session = await getServerSession(authOptions);

  const squad = await prisma.squad.findUnique({
    where: { id: params.squadId },
    include: {
      members: {
        include: {
          platformHandles: { where: { platform: "CODEFORCES" } },
          submissions: { select: { solvedAt: true } },
        },
      },
    },
  });

  if (!squad) redirect("/mentor");
  // Ownership guard — a mentor may only view squads they lead (Admins bypass via role check upstream).
  if (session!.user.role === "MENTOR" && squad.mentorId !== session!.user.id) {
    redirect("/mentor");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{squad.name}</h1>
        <p className="text-muted-foreground">{squad.description}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {squad.members.map((member) => {
          const activityByDate: Record<string, number> = {};
          for (const s of member.submissions) {
            const key = s.solvedAt.toISOString().slice(0, 10);
            activityByDate[key] = (activityByDate[key] ?? 0) + 1;
          }
          const rank = cfRatingToRank(member.platformHandles[0]?.currentRating);

          return (
            <Card key={member.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{member.name}</CardTitle>
                  <Badge className={rank.colorClass} variant="outline">
                    {rank.title}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <ConsistencyHeatmap activityByDate={activityByDate} weeks={12} />
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

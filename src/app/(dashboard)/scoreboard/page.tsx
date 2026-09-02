// src/app/(dashboard)/scoreboard/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ScoreboardView, TraineeScoreboardRow, SquadScoreboardRow } from "@/components/dashboard/ScoreboardView";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Scoreboard | ICPC AAST Aswan",
  description: "Community rankings and squad performance leaderboard",
};

export default async function ScoreboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const [trainees, squads] = await Promise.all([
    prisma.user.findMany({
      where: { role: "TRAINEE" },
      select: {
        id: true,
        name: true,
        squadId: true,
        squad: { select: { id: true, name: true } },
        platformHandles: {
          where: { platform: "CODEFORCES" },
          select: { handle: true, currentRating: true, maxRating: true },
        },
        _count: { select: { submissions: true } },
        submissions: {
          where: { solvedAt: { gte: sevenDaysAgo } },
          select: { id: true },
        },
      },
    }),
    prisma.squad.findMany({
      include: {
        mentor: { select: { name: true } },
        members: {
          select: {
            id: true,
            platformHandles: {
              where: { platform: "CODEFORCES" },
              select: { currentRating: true },
            },
            _count: { select: { submissions: true } },
          },
        },
      },
    }),
  ]);

  const traineeRows: TraineeScoreboardRow[] = trainees.map((t) => {
    const cf = t.platformHandles[0];
    return {
      id: t.id,
      name: t.name,
      squadId: t.squadId,
      squadName: t.squad?.name ?? null,
      cfHandle: cf?.handle ?? null,
      currentRating: cf?.currentRating ?? null,
      maxRating: cf?.maxRating ?? null,
      totalSolved: t._count.submissions,
      recentSolved: t.submissions.length,
    };
  });

  const squadRows: SquadScoreboardRow[] = squads.map((s) => {
    const totalMembers = s.members.length;
    const totalSolves = s.members.reduce((sum, m) => sum + m._count.submissions, 0);
    const ratedMembers = s.members
      .map((m) => m.platformHandles[0]?.currentRating)
      .filter((r): r is number => r != null);
    const avgRating =
      ratedMembers.length > 0
        ? Math.round(ratedMembers.reduce((sum, r) => sum + r, 0) / ratedMembers.length)
        : null;

    return {
      id: s.id,
      name: s.name,
      description: s.description,
      mentorName: s.mentor.name,
      totalMembers,
      totalSolves,
      avgRating,
    };
  });

  return <ScoreboardView trainees={traineeRows} squads={squadRows} />;
}

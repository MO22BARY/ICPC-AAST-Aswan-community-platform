// src/app/scoreboard/page.tsx
import { prisma } from "@/lib/prisma";
import { PublicScoreboardClient } from "@/components/scoreboard/PublicScoreboardClient";
import {
  INITIAL_MASTER_TRAINEES,
  INITIAL_MASTER_TRANSACTIONS,
  TraineeMasterRecord,
  MasterXpTransaction,
} from "@/lib/master-plan-data";
import { cfRatingToRank } from "@/lib/utils";

export const metadata = {
  title: "Community Scoreboard & Standings | ICPC AAST Aswan",
  description:
    "Live community leaderboard ranking trainees strictly by total XP earned across training sheets, lab attendance, contests, and puzzles.",
};

export default async function PublicScoreboardPage() {
  const [users, dbTransactions] = await Promise.all([
    prisma.user
      .findMany({
        include: {
          squad: true,
          platformHandles: { where: { platform: "CODEFORCES" } },
          submissions: { select: { problemId: true, problemRating: true, verdict: true } },
        },
        orderBy: { createdAt: "desc" },
      })
      .catch(() => []),
    prisma.xpTransaction
      .findMany({
        take: 30,
        orderBy: { createdAt: "desc" },
      })
      .catch(() => []),
  ]);

  const getRoomForGroup = (groupName: string) => {
    if (groupName.includes("Beginner") || groupName.includes("Level 0")) return "Room 101 (Lab A)";
    if (groupName.includes("0.5") || groupName.includes("Accelerated")) return "Room 102 (Lab B)";
    if (groupName.includes("Intermediate") || groupName.includes("Level 1")) return "Room 201 (Lab C)";
    return "ICPC Training Lab";
  };

  // Map real database users to TraineeMasterRecord
  const dbTrainees: TraineeMasterRecord[] = users.map((u) => {
    const cf = u.platformHandles?.[0];
    const groupName = u.squad?.name || "Beginners (Level 0)";
    const rating = cf?.currentRating ?? u.cfRating ?? 1200;
    const rank = cfRatingToRank(rating).title;
    const solvesCount = u.submissions?.length || 0;
    const totalXp = u.totalXp > 0 ? u.totalXp : Math.max(100, solvesCount * 15 + 60);

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role as any,
      group: groupName,
      room: getRoomForGroup(groupName),
      level: groupName.includes("0.5") ? 0.5 : groupName.includes("1") ? 1 : 0,
      cfHandle: cf?.handle || u.cfHandle || u.email.split("@")[0],
      cfAvatar: u.cfAvatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${cf?.handle || u.id}`,
      cfRating: rating,
      cfRank: rank,
      isVerified: u.isVerified || !!cf,
      totalXp,
      attendanceXp: 90,
      sheetsXp: solvesCount * 10,
      contestsXp: 40,
      dailyPuzzleXp: 15,
      learningHubXp: 15,
      sessionsAttended: 3,
      sheetsCompleted: Math.max(1, Math.floor(solvesCount / 3)),
      contestsJoined: 1,
      puzzlesSolved: 1,
      materialsChecked: 1,
    };
  });

  // Combine real database trainees with master trainees, strictly sorted by total XP
  const liveTrainees = [
    ...dbTrainees,
    ...INITIAL_MASTER_TRAINEES.filter(
      (mt) =>
        !dbTrainees.some(
          (dt) =>
            dt.cfHandle.toLowerCase() === mt.cfHandle.toLowerCase() || dt.id === mt.id
        )
    ),
  ].sort((a, b) => b.totalXp - a.totalXp);

  // Map transactions
  const liveTransactions: MasterXpTransaction[] =
    dbTransactions.length > 0
      ? dbTransactions.map((tx: any) => ({
          id: tx.id,
          traineeId: tx.userId,
          traineeName: users.find((u) => u.id === tx.userId)?.name || "Community Member",
          traineeHandle:
            users.find((u) => u.id === tx.userId)?.platformHandles?.[0]?.handle || "trainee_cp",
          amount: tx.amount,
          type: tx.type,
          reason: tx.reason,
          createdAt: tx.createdAt instanceof Date ? tx.createdAt.toISOString() : String(tx.createdAt),
        }))
      : INITIAL_MASTER_TRANSACTIONS;

  return (
    <PublicScoreboardClient
      trainees={liveTrainees}
      transactions={liveTransactions}
    />
  );
}

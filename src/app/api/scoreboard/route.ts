import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { deriveSquadLevel } from "@/lib/squad-level";
import { loadProblemIdsByLevel } from "@/lib/sheet-assignment";
import { getXpBucketsByUser } from "@/lib/services/xpService";

export const dynamic = "force-dynamic";

export async function GET() {
  const [users, rooms, bucketsByUser, submissionRows, problemIdsByLevel] = await Promise.all([
    prisma.user.findMany({
      where: { role: Role.TRAINEE },
      select: {
        id: true,
        username: true,
        name: true,
        image: true,
        role: true,
        cfHandle: true,
        cfAvatar: true,
        cfRank: true,
        cfRating: true,
        totalXp: true,
        isVerified: true,
        squad: { select: { id: true, name: true } },
        _count: {
          select: {
            attendances: true,
          },
        },
      },
      // This feed is public — emails are never shipped to unauthenticated clients.
      // Tie-break by name so equal-XP trainees keep a stable rank order.
      orderBy: [{ totalXp: "desc" }, { name: "asc" }],
      take: 1000,
    }),
    // Rooms are keyed to squads through TrainingRoom.assignedGroupId, so the
    // "room" column can show the real allocation instead of a placeholder.
    prisma.trainingRoom.findMany({
      select: { assignedGroupId: true, name: true, roomNumber: true },
    }),
    getXpBucketsByUser(),
    // Solve counts are group-scoped: only problems assigned through the
    // trainee's own level sheets count, never public Codeforces activity.
    prisma.submission.findMany({ select: { userId: true, problemId: true } }),
    loadProblemIdsByLevel(),
  ]);

  const levelByUserId = new Map(users.map((u) => [u.id, deriveSquadLevel(u.squad?.name)]));
  const solvesByUserId = new Map<string, number>();
  for (const row of submissionRows) {
    const level = levelByUserId.get(row.userId);
    if (level == null) continue;
    if (!problemIdsByLevel.get(level)?.has(row.problemId)) continue;
    solvesByUserId.set(row.userId, (solvesByUserId.get(row.userId) ?? 0) + 1);
  }

  const roomByGroupId = new Map(
    rooms.filter((room) => room.assignedGroupId).map((room) => [room.assignedGroupId, room.roomNumber || room.name])
  );

  return NextResponse.json({
    trainees: users.map((user) => {
      const buckets = bucketsByUser.get(user.id);
      const groupName = user.squad?.name || "Unassigned";

      return {
        ...user,
        group: groupName,
        squad: groupName,
        room: roomByGroupId.get(user.squad?.id ?? "") ?? "Unassigned",
        level: deriveSquadLevel(user.squad?.name),
        cfHandle: user.cfHandle || "",
        cfAvatar: user.cfAvatar || "",
        cfRank: user.cfRank || "Unrated",
        cfRating: user.cfRating || 0,
        attendanceXp: buckets?.attendanceXp ?? 0,
        sheetsXp: buckets?.sheetsXp ?? 0,
        contestsXp: buckets?.contestsXp ?? 0,
        dailyPuzzleXp: buckets?.dailyPuzzleXp ?? 0,
        learningHubXp: buckets?.learningHubXp ?? 0,
        sessionsAttended: user._count.attendances,
        sheetsCompleted: buckets?.sheetsCompleted ?? 0,
        contestsJoined: buckets?.contestsJoined ?? 0,
        puzzlesSolved: buckets?.puzzlesSolved ?? 0,
        materialsChecked: buckets?.materialsChecked ?? 0,
        solvesCount: solvesByUserId.get(user.id) ?? 0,
      };
    }),
  });
}

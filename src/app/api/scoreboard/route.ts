import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const users = await prisma.user.findMany({
    where: { role: Role.TRAINEE },
    select: {
      id: true,
      name: true,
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
          submissions: true,
          attendances: true,
          puzzleSolves: true,
          materialSolves: true,
        },
      },
    },
    // This feed is public — emails are never shipped to unauthenticated clients.
    // Tie-break by name so equal-XP trainees keep a stable rank order.
    orderBy: [{ totalXp: "desc" }, { name: "asc" }],
    take: 1000,
  });

  return NextResponse.json({
    trainees: users.map((user) => ({
      ...user,
      group: user.squad?.name || "Unassigned",
      squad: user.squad?.name || "Unassigned",
      room: "Unassigned",
      level: 0,
      cfHandle: user.cfHandle || "",
      cfAvatar: user.cfAvatar || "",
      cfRank: user.cfRank || "Unrated",
      cfRating: user.cfRating || 0,
      attendanceXp: 0,
      sheetsXp: 0,
      contestsXp: 0,
      dailyPuzzleXp: 0,
      learningHubXp: 0,
      sessionsAttended: user._count.attendances,
      sheetsCompleted: user._count.materialSolves,
      contestsJoined: 0,
      puzzlesSolved: user._count.puzzleSolves,
      materialsChecked: user._count.materialSolves,
      solvesCount: user._count.submissions,
    })),
  });
}

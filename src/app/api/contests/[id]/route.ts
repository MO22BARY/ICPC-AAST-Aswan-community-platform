// src/app/api/contests/[id]/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageContests } from "@/lib/roles";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;
  const isHost = canManageContests(session.user.role);

  const [me, contest] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, cfHandle: true, isVerified: true },
    }),
    prisma.contest.findUnique({
      where: { id: context.params.id },
      include: {
        createdBy: { select: { id: true, username: true, name: true } },
        problems: { orderBy: { order: "asc" } },
        participants: {
          orderBy: [{ totalScore: "desc" }, { lastSolveAt: "asc" }, { joinedAt: "asc" }],
          include: {
            user: {
              select: {
                id: true,
                username: true,
                name: true,
                cfHandle: true,
                cfRating: true,
                titleColor: true,
              },
            },
            submissions: true,
          },
        },
      },
    }),
  ]);

  if (!contest) {
    return NextResponse.json({ error: "Contest not found." }, { status: 404 });
  }

  // Hide actual problem links/names while UPCOMING for non-staff so nobody peeks early!
  const revealProblems = contest.status !== "UPCOMING" || isHost;
  const joined = contest.participants.some((p) => p.userId === userId);

  return NextResponse.json({
    currentUser: {
      id: userId,
      cfHandle: me?.cfHandle ?? null,
      isVerified: Boolean(me?.isVerified && me?.cfHandle),
      canManage: isHost,
      joined,
    },
    contest: {
      id: contest.id,
      title: contest.title,
      description: contest.description,
      durationMinutes: contest.durationMinutes,
      status: contest.status,
      startedAt: contest.startedAt,
      endsAt: contest.endsAt,
      endedAt: contest.endedAt,
      lastSyncedAt: contest.lastSyncedAt,
      xpAwarded: contest.xpAwarded,
      createdAt: contest.createdAt,
      createdBy: contest.createdBy,
      problemCount: contest.problems.length,
      problems: revealProblems
        ? contest.problems
        : contest.problems.map((p) => ({
            id: p.id,
            order: p.order,
            label: p.label,
            basePoints: p.basePoints,
            locked: true,
          })),
      participants: contest.participants.map((p, idx) => ({
        id: p.id,
        rank: idx + 1,
        userId: p.userId,
        user: p.user,
        totalScore: p.totalScore,
        solvedCount: p.solvedCount,
        lastSolveAt: p.lastSolveAt,
        joinedAt: p.joinedAt,
        submissions: p.submissions.map((s) => ({
          problemId: s.problemId,
          solved: s.solved,
          pointsEarned: s.pointsEarned,
          wrongAttempts: s.wrongAttempts,
          solveMinute: s.solveMinute,
        })),
      })),
    },
  });
}

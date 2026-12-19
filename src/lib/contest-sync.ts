// src/lib/contest-sync.ts
// Shared server-side Codeforces verdict sync & contest finalization helper.
import { prisma } from "@/lib/prisma";
import { fetchRecentUserSubmissions } from "@/lib/duels";
import { evaluateContestParticipant } from "@/lib/contests";
import { awardContestXp } from "@/lib/xp-engine";

export async function syncAndMaybeFinalizeContest(
  contestId: string,
  opts?: { forceEnd?: boolean }
) {
  const contest = await prisma.contest.findUnique({
    where: { id: contestId },
    include: {
      problems: { orderBy: { order: "asc" } },
      participants: {
        include: {
          user: { select: { id: true, username: true, cfHandle: true } },
        },
      },
    },
  });

  if (!contest) return { error: "Contest not found.", status: 404 as const };
  if (contest.status !== "LIVE" || !contest.startedAt || !contest.endsAt) {
    return { contest, synced: false, ended: contest.status === "ENDED" };
  }

  const now = new Date();
  const shouldEnd = Boolean(opts?.forceEnd || now.getTime() >= contest.endsAt.getTime());
  const effectiveEndsAt = opts?.forceEnd && now.getTime() < contest.endsAt.getTime() ? now : contest.endsAt;

  // Fetch Codeforces user.status for each participant with a linked handle (batched 5 at a time to be polite to CF API)
  const problemSpecs = contest.problems.map((p) => ({
    id: p.id,
    problemId: p.problemId,
    basePoints: p.basePoints,
  }));

  const evals: ReturnType<typeof evaluateContestParticipant>[] = [];
  const batchSize = 5;
  for (let i = 0; i < contest.participants.length; i += batchSize) {
    const slice = contest.participants.slice(i, i + batchSize);
    const results = await Promise.all(
      slice.map(async (part) => {
        if (!part.user.cfHandle) return null;
        try {
          const subs = await fetchRecentUserSubmissions(part.user.cfHandle, 60);
          return evaluateContestParticipant({
            participantId: part.id,
            userId: part.userId,
            startedAt: contest.startedAt!,
            endsAt: effectiveEndsAt,
            durationMinutes: contest.durationMinutes,
            problems: problemSpecs,
            submissions: subs,
          });
        } catch {
          return null;
        }
      })
    );
    for (const r of results) {
      if (r) evals.push(r);
    }
  }

  // Persist all participant scores & per-problem verdict rows
  await prisma.$transaction(async (tx) => {
    for (const ev of evals) {
      await tx.contestParticipant.update({
        where: { id: ev.participantId },
        data: {
          totalScore: ev.totalScore,
          solvedCount: ev.solvedCount,
          lastSolveAt: ev.lastSolveAt,
        },
      });
      for (const pr of ev.problemResults) {
        if (!pr.solved && pr.wrongAttempts === 0) continue;
        await tx.contestSubmission.upsert({
          where: {
            participantId_problemId: {
              participantId: ev.participantId,
              problemId: pr.problemRowId,
            },
          },
          create: {
            contestId: contest.id,
            participantId: ev.participantId,
            problemId: pr.problemRowId,
            userId: ev.userId,
            solved: pr.solved,
            pointsEarned: pr.pointsEarned,
            wrongAttempts: pr.wrongAttempts,
            solvedAt: pr.solvedAt,
            solveMinute: pr.solveMinute,
          },
          update: {
            solved: pr.solved,
            pointsEarned: pr.pointsEarned,
            wrongAttempts: pr.wrongAttempts,
            solvedAt: pr.solvedAt,
            solveMinute: pr.solveMinute,
          },
        });
      }
    }

    await tx.contest.update({
      where: { id: contest.id },
      data: {
        lastSyncedAt: now,
        ...(shouldEnd ? { status: "ENDED", endedAt: now, endsAt: effectiveEndsAt } : {}),
      },
    });
  });

  // If contest just ended, award Contest XP once via src/lib/xp-engine.ts
  let awardedCount = 0;
  if (shouldEnd && !contest.xpAwarded) {
    const finalParticipants = await prisma.contestParticipant.findMany({
      where: { contestId: contest.id },
      orderBy: [{ totalScore: "desc" }, { lastSolveAt: "asc" }, { joinedAt: "asc" }],
      select: { userId: true, totalScore: true, solvedCount: true },
    });
    const standings = finalParticipants.map((p, idx) => ({
      userId: p.userId,
      rank: idx + 1,
      solvedCount: p.solvedCount,
    }));
    const xpRes = await awardContestXp({
      contestId: contest.id,
      contestTitle: contest.title,
      standings,
    });
    awardedCount = xpRes.awardedCount;
    await prisma.contest.update({
      where: { id: contest.id },
      data: { xpAwarded: true },
    });
  }

  return { synced: true, ended: shouldEnd, awardedCount };
}

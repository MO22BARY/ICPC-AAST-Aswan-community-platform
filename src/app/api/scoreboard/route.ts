import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { traineeWhere } from "@/lib/roles";
import { deriveSquadLevel } from "@/lib/squad-level";
import { loadProblemIdsByLevel, loadTickedCfProblemIdsByUser } from "@/lib/sheet-assignment";
import { getXpBucketsByUser } from "@/lib/services/xpService";
import { labDayRangeUtc, labWeekStart } from "@/lib/server-time";
import {
  getWinterCampCutoffUtc,
  getWinterCampStartDate,
  type ScoreboardSeason,
} from "@/lib/season";

export const dynamic = "force-dynamic";

// The standings are ordered by XP, so a small feed is exactly the top of the board.
const MAX_FEED = 1000;

export async function GET(request: NextRequest) {
  const requested = Number(request.nextUrl.searchParams.get("limit"));
  const take =
    Number.isInteger(requested) && requested > 0 && requested <= MAX_FEED ? requested : MAX_FEED;

  const rawSeason = request.nextUrl.searchParams.get("season")?.toLowerCase();
  const season: ScoreboardSeason =
    rawSeason === "previous" || rawSeason === "week" ? rawSeason : "winter";

  const winterCampStartDate = await getWinterCampStartDate();
  const cutoff = getWinterCampCutoffUtc(winterCampStartDate);
  const weekStartDate = season === "week" ? labWeekStart() : null;
  const dateFilter: Prisma.DateTimeFilter | undefined = weekStartDate
    ? { gte: labDayRangeUtc(weekStartDate).start }
    : cutoff
      ? season === "previous"
        ? { lt: cutoff }
        : { gte: cutoff }
      : undefined;

  // When a season cutoff is active, totalXp comes from the ledger window rather
  // than User.totalXp, so we read the full trainee population and slice after
  // sorting by the seasonal total.
  const isFeedWithoutCutoff = !dateFilter && take < MAX_FEED;

  const [users, rooms, bucketsByUser, problemIdsByLevel] = await Promise.all([
    prisma.user.findMany({
      where: traineeWhere(),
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
        titleColor: true,
        squad: { select: { id: true, name: true } },
        _count: {
          select: {
            attendances: {
              where: {
                present: true,
                ...(dateFilter ? { markedAt: dateFilter } : {}),
              },
            },
          },
        },
      },
      orderBy: [{ totalXp: "desc" }, { name: "asc" }],
      take: isFeedWithoutCutoff ? take : MAX_FEED,
    }),
    prisma.trainingRoom.findMany({
      select: { assignedGroupId: true, name: true, roomNumber: true },
    }),
    getXpBucketsByUser(dateFilter),
    loadProblemIdsByLevel(),
  ]);

  const levelByUserId = new Map(users.map((u) => [u.id, deriveSquadLevel(u.squad?.name)]));

  const assignedProblemIds = [
    ...new Set([...problemIdsByLevel.values()].flatMap((ids) => [...ids])),
  ];
  const feedIds = isFeedWithoutCutoff ? users.map((u) => u.id) : undefined;
  const [solvedRows, tickedIdsByUser] = await Promise.all([
    assignedProblemIds.length
      ? prisma.submission.groupBy({
          by: ["userId", "problemId"],
          where: {
            problemId: { in: assignedProblemIds },
            ...(feedIds ? { userId: { in: feedIds } } : {}),
            ...(dateFilter ? { solvedAt: dateFilter } : {}),
          },
        })
      : Promise.resolve([]),
    loadTickedCfProblemIdsByUser(levelByUserId, feedIds),
  ]);

  const solvedIdsByUser = new Map<string, Set<string>>();
  const addSolve = (userId: string, problemId: string) => {
    const ids = solvedIdsByUser.get(userId) ?? new Set<string>();
    ids.add(problemId);
    solvedIdsByUser.set(userId, ids);
  };
  for (const row of solvedRows) {
    const level = levelByUserId.get(row.userId);
    if (level == null) continue;
    if (!problemIdsByLevel.get(level)?.has(row.problemId)) continue;
    addSolve(row.userId, row.problemId);
  }
  if (!dateFilter) {
    for (const [userId, problemIds] of tickedIdsByUser) {
      for (const problemId of problemIds) addSolve(userId, problemId);
    }
  }

  const roomByGroupId = new Map(
    rooms
      .filter((room) => room.assignedGroupId)
      .map((room) => [room.assignedGroupId, room.roomNumber || room.name])
  );

  const mapped = users.map((user) => {
    const buckets = bucketsByUser.get(user.id);
    const groupName = user.squad?.name || "Unassigned";
    const seasonalXp = dateFilter ? Math.max(0, buckets?.totalXp ?? 0) : user.totalXp;

    return {
      ...user,
      totalXp: seasonalXp,
      group: groupName,
      squad: groupName,
      room: roomByGroupId.get(user.squad?.id ?? "") ?? "Unassigned",
      level: deriveSquadLevel(user.squad?.name),
      cfHandle: user.cfHandle || "",
      cfAvatar: user.cfAvatar || "",
      cfRank: user.cfRank || "Unrated",
      cfRating: user.cfRating ?? null,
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
      solvesCount: solvedIdsByUser.get(user.id)?.size ?? 0,
    };
  });

  if (dateFilter) {
    mapped.sort((a, b) => b.totalXp - a.totalXp || a.name.localeCompare(b.name));
  }

  return NextResponse.json({
    // The week lists who scored in it; the seasons list everyone who trains here.
    trainees: (weekStartDate ? mapped.filter((t) => t.totalXp > 0) : mapped).slice(0, take),
    season,
    winterCampStartDate,
    weekStartDate,
  });
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { traineeWhere } from "@/lib/roles";
import { deriveSquadLevel } from "@/lib/squad-level";
import { loadProblemIdsByLevel, loadTickedCfProblemIdsByUser } from "@/lib/sheet-assignment";
import { getXpBucketsByUser } from "@/lib/services/xpService";

export const dynamic = "force-dynamic";

// The standings are ordered by XP, so a small feed is exactly the top of the board.
const MAX_FEED = 1000;

export async function GET(request: NextRequest) {
  // `?limit=N` serves the top N trainees. The community sidebar only paints five
  // rows, and without this it shipped (and computed) the whole roster a second
  // time on the same page view. No param keeps the full standings feed.
  const requested = Number(request.nextUrl.searchParams.get("limit"));
  const take =
    Number.isInteger(requested) && requested > 0 && requested <= MAX_FEED ? requested : MAX_FEED;
  const isFeed = take < MAX_FEED;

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
        // A trainee whose account holds a community role wears its colour as his
        // name colour, so the board has to ship the key — never the raw colour.
        titleColor: true,
        squad: { select: { id: true, name: true } },
        _count: {
          select: {
            attendances: { where: { present: true } },
          },
        },
      },
      // This feed is public — emails are never shipped to unauthenticated clients.
      // Tie-break by name so equal-XP trainees keep a stable rank order.
      orderBy: [{ totalXp: "desc" }, { name: "asc" }],
      take,
    }),
    // Rooms are keyed to squads through TrainingRoom.assignedGroupId, so the
    // "room" column can show the real allocation instead of a placeholder.
    prisma.trainingRoom.findMany({
      select: { assignedGroupId: true, name: true, roomNumber: true },
    }),
    getXpBucketsByUser(),
    loadProblemIdsByLevel(),
  ]);

  const levelByUserId = new Map(users.map((u) => [u.id, deriveSquadLevel(u.squad?.name)]));

  // Solve counts are group-scoped: only problems assigned through the trainee's
  // own level sheets count, never public Codeforces activity. Postgres applies
  // that filter — the table holds every recorded solve of every trainee, and this
  // page has never counted anything else. Grouped per (user, problem) because
  // (userId, platform, problemId) is unique, so a group is one solve.
  const assignedProblemIds = [
    ...new Set([...problemIdsByLevel.values()].flatMap((ids) => [...ids])),
  ];
  const feedIds = isFeed ? users.map((u) => u.id) : undefined;
  const [solvedRows, tickedIdsByUser] = await Promise.all([
    assignedProblemIds.length
      ? prisma.submission.groupBy({
          by: ["userId", "problemId"],
          // A five-row feed groups five trainees' solves, not the whole table's.
          where: { problemId: { in: assignedProblemIds }, ...(feedIds ? { userId: { in: feedIds } } : {}) },
        })
      : Promise.resolve([]),
    // The public API cannot see private-group solves, so the ticks a coach left on
    // those sheets are often the only record that a problem was solved at all.
    loadTickedCfProblemIdsByUser(levelByUserId, feedIds),
  ]);

  // A problem counts once, whether it arrived as a synced submission or as a tick —
  // the same dedup the trainee profile applies, so the two surfaces cannot disagree
  // about how much a trainee has solved.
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
  for (const [userId, problemIds] of tickedIdsByUser) {
    for (const problemId of problemIds) addSolve(userId, problemId);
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
    }),
  });
}

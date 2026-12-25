// src/lib/team-duel-store.ts
// Server-side reads and writes behind /api/team-duels.
import type { Prisma, TeamDuel } from "@prisma/client";
import { submissionsSince } from "@/lib/champions-match-store";
import { cfProblemKey, fetchCfProblemset, fetchUserSolvedProblemIds, pickDuelProblems } from "@/lib/duels";
import { holdPlayers } from "@/lib/duel-store";
import { prisma } from "@/lib/prisma";
import { judgeTeamDuel, SETTLE_MS, type TeamDuelRulesKey } from "@/lib/team-duels";

/** A refusal the visitor should read, with its HTTP status. */
export class TeamDuelError extends Error {
  constructor(
    message: string,
    readonly status = 409
  ) {
    super(message);
  }
}

/** A lobby nobody started by then is over: it blocks no one and is listed nowhere. */
const LOBBY_MS = 6 * 60 * 60_000;
const lobbyOpenSince = () => new Date(Date.now() - LOBBY_MS);

const PLAYER_INCLUDE = {
  user: {
    select: { id: true, username: true, name: true, cfHandle: true, cfRating: true, titleColor: true, isVerified: true },
  },
} as const;

const DUEL_INCLUDE = {
  host: { select: { id: true, name: true } },
  players: { include: PLAYER_INCLUDE, orderBy: { createdAt: "asc" } },
  problems: { orderBy: { order: "asc" }, include: { submissions: true } },
} as const satisfies Prisma.TeamDuelInclude;

type FullDuel = Prisma.TeamDuelGetPayload<{ include: typeof DUEL_INCLUDE }>;

function judge(duel: FullDuel) {
  if (!duel.startedAt || !duel.endsAt) return null;
  return judgeTeamDuel({
    rules: duel.rules,
    teams: duel.teams,
    problems: duel.problems,
    submissions: duel.problems.flatMap((p) => p.submissions.map((s) => ({ ...s, sentAt: s.sentAt.getTime() }))),
    players: duel.players.map((p) => ({
      id: p.id,
      team: p.team,
      leftAt: p.leftAt?.getTime() ?? null,
      checkedAt: p.checkedAt?.getTime() ?? null,
    })),
    startedAt: duel.startedAt.getTime(),
    endsAt: duel.endsAt.getTime(),
  });
}

/** Why the duel cannot start yet, or null when it can. */
function startBlock(duel: FullDuel): string | null {
  if (duel.status !== "LOBBY") return "This duel has already started.";
  const sides = Array.from({ length: duel.teams }, (_, team) => duel.players.filter((p) => p.team === team).length);
  if (sides.some((n) => n === 0)) return "Every team needs at least one player.";
  if (duel.players.some((p) => !p.ready)) return "Waiting for everyone to be ready.";
  return null;
}

const view = (duel: FullDuel, userId: string) => {
  const verdict = judge(duel);
  const expired = duel.status === "LOBBY" && duel.createdAt < lobbyOpenSince();
  return {
    /** The server's clock: the countdown never trusts the viewer's. */
    now: new Date(),
    id: duel.id,
    status: expired ? ("CANCELLED" as const) : duel.status,
    rules: duel.rules,
    teams: duel.teams,
    teamSize: duel.teamSize,
    problemCount: duel.problemCount,
    durationMinutes: duel.durationMinutes,
    ratingMin: duel.ratingMin,
    ratingMax: duel.ratingMax,
    tags: duel.tags,
    startedAt: duel.startedAt,
    endsAt: duel.endsAt,
    winnerTeam: duel.winnerTeam,
    ending: duel.status === "COMPLETED" ? (verdict?.ending ?? null) : null,
    hostName: duel.host?.name ?? null,
    isHost: duel.hostId === userId,
    startBlock: startBlock(duel),
    me: duel.players.find((p) => p.userId === userId)?.id ?? null,
    players: duel.players.map((p) => ({
      id: p.id,
      team: p.team,
      ready: p.ready,
      left: p.leftAt !== null,
      username: p.user.username,
      name: p.user.name,
      cfHandle: p.user.cfHandle,
      cfRating: p.user.cfRating,
      titleColor: p.user.titleColor,
    })),
    problems: duel.problems.map(({ id, order, points, problemId, name, rating, url }) => ({
      id,
      order,
      points,
      problemId,
      name,
      rating,
      url,
    })),
    standings: verdict?.standings ?? [],
  };
};

export type TeamDuelView = ReturnType<typeof view>;

export async function readTeamDuel(duelId: string, userId: string): Promise<TeamDuelView> {
  const duel = await prisma.teamDuel.findUnique({ where: { id: duelId }, include: DUEL_INCLUDE });
  if (!duel) throw new TeamDuelError("This team duel does not exist.", 404);
  return view(duel, userId);
}

/** What the arena lists: lobbies to join, duels being played, and the last results. */
export async function listTeamDuels(userId: string) {
  const rows = await prisma.teamDuel.findMany({
    where: {
      OR: [{ status: "LOBBY", createdAt: { gte: lobbyOpenSince() } }, { status: { in: ["ACTIVE", "COMPLETED"] } }],
    },
    orderBy: { createdAt: "desc" },
    take: 40,
    include: { host: { select: { name: true } }, players: { select: { userId: true, team: true, leftAt: true } } },
  });
  const finished = rows.filter((d) => d.status === "COMPLETED").slice(0, 5);
  return rows
    .filter((d) => d.status !== "COMPLETED" || finished.includes(d))
    .map((d) => ({
      id: d.id,
      status: d.status,
      rules: d.rules,
      teams: d.teams,
      teamSize: d.teamSize,
      problemCount: d.problemCount,
      durationMinutes: d.durationMinutes,
      ratingMin: d.ratingMin,
      ratingMax: d.ratingMax,
      winnerTeam: d.winnerTeam,
      hostName: d.host?.name ?? null,
      joined: d.players.length,
      mine: d.players.some((p) => p.userId === userId && !p.leftAt),
      myTeam: d.players.find((p) => p.userId === userId)?.team ?? null,
    }));
}

export type TeamDuelListItem = Awaited<ReturnType<typeof listTeamDuels>>[number];

async function requireHandle(userId: string) {
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isVerified: true, cfHandle: true } });
  if (!me?.isVerified || !me.cfHandle) {
    throw new TeamDuelError("Verify your Codeforces handle in Settings first.", 403);
  }
}

/** One team duel at a time. Call it while holding the player's row. */
async function requireFree(tx: Prisma.TransactionClient, userId: string, except?: string) {
  const other = await tx.teamDuelPlayer.findFirst({
    where: {
      userId,
      leftAt: null,
      duelId: { not: except },
      duel: { OR: [{ status: "ACTIVE" }, { status: "LOBBY", createdAt: { gte: lobbyOpenSince() } }] },
    },
    select: { id: true },
  });
  if (other) throw new TeamDuelError("You are already in another team duel. Leave it first.");
}

export interface TeamDuelSettings {
  rules: TeamDuelRulesKey;
  teams: number;
  teamSize: number;
  problemCount: number;
  durationMinutes: number;
  ratingMin: number;
  ratingMax: number;
  tags: string[];
}

export async function createTeamDuel(hostId: string, settings: TeamDuelSettings): Promise<string> {
  await requireHandle(hostId);
  return prisma.$transaction(async (tx) => {
    await holdPlayers(tx, [hostId]);
    await requireFree(tx, hostId);
    const duel = await tx.teamDuel.create({
      data: { ...settings, hostId, players: { create: { userId: hostId, team: 0 } } },
    });
    return duel.id;
  });
}

/** Runs a lobby change while holding the duel's row, so the last place is given once. */
async function withDuel<T>(
  duelId: string,
  work: (tx: Prisma.TransactionClient, duel: TeamDuel & { players: { id: string; userId: string; team: number }[] }) => Promise<T>
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "TeamDuel" WHERE id = ${duelId} FOR UPDATE`;
      const duel = await tx.teamDuel.findUnique({
        where: { id: duelId },
        include: { players: { where: { leftAt: null }, select: { id: true, userId: true, team: true } } },
      });
      if (!duel) throw new TeamDuelError("This team duel does not exist.", 404);
      return work(tx, duel);
    },
    { timeout: 15_000 }
  );
}

function requireLobby(duel: TeamDuel) {
  if (duel.status === "LOBBY" && duel.createdAt >= lobbyOpenSince()) return;
  throw new TeamDuelError(duel.status === "ACTIVE" ? "This duel has already started." : "This lobby is closed.");
}

/** Takes a place in a team, or moves to another one. */
export async function takeSeat(duelId: string, userId: string, team: number) {
  await requireHandle(userId);
  await prisma.$transaction(async (tx) => {
    // The person first, then the duel: every path that needs both takes them in this order.
    await holdPlayers(tx, [userId]);
    await requireFree(tx, userId, duelId);
    await tx.$queryRaw`SELECT id FROM "TeamDuel" WHERE id = ${duelId} FOR UPDATE`;
    const duel = await tx.teamDuel.findUnique({ where: { id: duelId }, include: { players: true } });
    if (!duel) throw new TeamDuelError("This team duel does not exist.", 404);
    requireLobby(duel);
    if (team < 0 || team >= duel.teams) throw new TeamDuelError("There is no such team.", 400);
    const mine = duel.players.find((p) => p.userId === userId);
    if (mine?.team === team) return;
    if (duel.players.filter((p) => p.team === team).length >= duel.teamSize) {
      throw new TeamDuelError("That team is full.");
    }
    if (mine) await tx.teamDuelPlayer.update({ where: { id: mine.id }, data: { team, ready: false } });
    else await tx.teamDuelPlayer.create({ data: { duelId, userId, team } });
  });
}

/** Marks a player ready. The last one of a full lobby starts the duel. */
export async function setTeamReady(duelId: string, userId: string, ready: boolean) {
  const complete = await withDuel(duelId, async (tx, duel) => {
    requireLobby(duel);
    const mine = duel.players.find((p) => p.userId === userId);
    if (!mine) throw new TeamDuelError("Join a team first.", 403);
    await tx.teamDuelPlayer.update({ where: { id: mine.id }, data: { ready } });
    if (!ready || duel.players.length < duel.teams * duel.teamSize) return false;
    return (await tx.teamDuelPlayer.count({ where: { duelId, ready: false } })) === 0;
  });
  if (complete) await startTeamDuel(duelId);
}

/** Leaves; the host's leaving closes the lobby. In a running duel the team plays on. */
export async function leaveTeamDuel(duelId: string, userId: string) {
  await withDuel(duelId, async (tx, duel) => {
    const mine = duel.players.find((p) => p.userId === userId);
    if (!mine) return;
    if (duel.status === "LOBBY") {
      if (duel.hostId === userId) {
        await tx.teamDuel.update({ where: { id: duelId }, data: { status: "CANCELLED", completedAt: new Date() } });
      } else {
        await tx.teamDuelPlayer.delete({ where: { id: mine.id } });
      }
    } else if (duel.status === "ACTIVE") {
      await tx.teamDuelPlayer.update({ where: { id: mine.id }, data: { leftAt: new Date() } });
      await settle(tx, duelId);
    }
  });
}

/** The host clears a place in the lobby. */
export async function removeFromLobby(duelId: string, playerId: string) {
  await withDuel(duelId, async (tx, duel) => {
    requireLobby(duel);
    const player = duel.players.find((p) => p.id === playerId);
    if (player?.userId === duel.hostId) throw new TeamDuelError("The host stays. Close the lobby instead.");
    if (player) await tx.teamDuelPlayer.delete({ where: { id: playerId } });
  });
}

/** Closes a duel without a result. */
export async function cancelTeamDuel(duelId: string) {
  const { count } = await prisma.teamDuel.updateMany({
    where: { id: duelId, status: { in: ["LOBBY", "ACTIVE"] } },
    data: { status: "CANCELLED", completedAt: new Date() },
  });
  if (!count) throw new TeamDuelError("This duel has already ended.");
}

export async function hostOf(duelId: string): Promise<string | null> {
  const duel = await prisma.teamDuel.findUnique({ where: { id: duelId }, select: { hostId: true } });
  if (!duel) throw new TeamDuelError("This team duel does not exist.", 404);
  return duel.hostId;
}

/** Codeforces turns parallel callers away, so a big lobby is read a few handles at a time. */
const READ_TOGETHER = 3;

export async function startTeamDuel(duelId: string) {
  const duel = await prisma.teamDuel.findUnique({ where: { id: duelId }, include: DUEL_INCLUDE });
  if (!duel) throw new TeamDuelError("This team duel does not exist.", 404);
  const block = startBlock(duel);
  if (block) throw new TeamDuelError(block);
  const unlinked = duel.players.find((p) => !p.user.isVerified || !p.user.cfHandle);
  if (unlinked) throw new TeamDuelError(`${unlinked.user.name} has no verified Codeforces handle any more.`);

  const solved = new Set<string>();
  let pool;
  try {
    pool = await fetchCfProblemset();
    const handles = duel.players.map((p) => p.user.cfHandle as string);
    for (let i = 0; i < handles.length; i += READ_TOGETHER) {
      const sets = await Promise.all(handles.slice(i, i + READ_TOGETHER).map(fetchUserSolvedProblemIds));
      for (const set of sets) for (const id of set) solved.add(id);
    }
  } catch (err) {
    console.error("[team-duels] start failed:", err);
    throw new TeamDuelError("Codeforces is not answering. Press start again in a minute.", 502);
  }
  const picked = pickDuelProblems(pool, solved, {
    mode: "LOCKOUT",
    problemCount: duel.problemCount,
    ratingMin: duel.ratingMin,
    ratingMax: duel.ratingMax,
    tags: duel.tags,
  });
  if (!picked.length) {
    throw new TeamDuelError(
      `Not enough problems rated ${duel.ratingMin}–${duel.ratingMax} that nobody here has solved. Open a lobby with a wider range or fewer topics.`,
      422
    );
  }

  await withDuel(duelId, async (tx, now) => {
    // Somebody else's press got here first.
    if (now.status !== "LOBBY") return;
    const seats = await tx.teamDuelPlayer.findMany({ where: { duelId } });
    const same =
      seats.length === duel.players.length && seats.every((s) => s.ready && duel.players.some((p) => p.id === s.id));
    if (!same) throw new TeamDuelError("The teams changed while the problems were picked. Start again.");
    const startedAt = new Date();
    await tx.teamDuelProblem.createMany({
      data: picked.map((p) => ({
        duelId,
        order: p.order,
        points: p.points,
        problemId: p.problemId,
        name: p.name,
        rating: p.rating,
        url: p.problemUrl,
      })),
    });
    await tx.teamDuel.update({
      where: { id: duelId },
      data: { status: "ACTIVE", startedAt, endsAt: new Date(startedAt.getTime() + duel.durationMinutes * 60_000) },
    });
  });
}

const SYNC_SPACING_MS = 5_000;
/** Handles asked in one go. The rest wait for the next turn, longest unread first. */
const HANDLES_PER_SYNC = 6;
/** A verdict still missing this long after the end no longer holds the result back. */
const VERDICT_WAIT_MS = 10 * 60_000;

const PENDING = new Set<string | undefined>([undefined, "TESTING", "SUBMITTED"]);
const NOT_A_TRY = new Set(["COMPILATION_ERROR", "SKIPPED"]);

/** Closes the duel once the judge says it is over. Call it while holding the duel's row. */
async function settle(tx: Prisma.TransactionClient, duelId: string) {
  const duel = await tx.teamDuel.findUniqueOrThrow({ where: { id: duelId }, include: DUEL_INCLUDE });
  const verdict = duel.status === "ACTIVE" ? judge(duel) : null;
  if (!verdict?.over) return;
  await tx.teamDuel.update({
    where: { id: duelId },
    data: { status: "COMPLETED", completedAt: new Date(), winnerTeam: verdict.winner },
  });
}

/** Reads new submissions. Every viewer calls this; one gets through every few seconds. */
export async function syncTeamDuel(duelId: string) {
  const now = new Date();
  const turn = await prisma.teamDuel.updateMany({
    where: {
      id: duelId,
      status: "ACTIVE",
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: new Date(now.getTime() - SYNC_SPACING_MS) } }],
    },
    data: { lastSyncedAt: now },
  });
  if (!turn.count) return;
  const duel = await prisma.teamDuel.findUniqueOrThrow({ where: { id: duelId }, include: DUEL_INCLUDE });
  const { startedAt, endsAt } = duel;
  if (!startedAt || !endsAt) return;

  // Nobody needs reading beyond the end of the duel, or beyond the moment they left.
  const waiting = duel.players
    .filter((p) => !p.checkedAt || p.checkedAt.getTime() < Math.min(endsAt.getTime(), p.leftAt?.getTime() ?? Infinity) + SETTLE_MS)
    .sort((a, b) => (a.checkedAt?.getTime() ?? 0) - (b.checkedAt?.getTime() ?? 0))
    .slice(0, HANDLES_PER_SYNC);
  const rowOf = new Map(duel.problems.map((p) => [p.problemId, p.id]));

  for (const player of waiting) {
    const asked = new Date();
    let subs;
    try {
      subs = await submissionsSince(player.user.cfHandle, startedAt);
    } catch (err) {
      // The next turn asks again.
      console.warn("[team-duels] Codeforces did not answer:", err);
      continue;
    }
    const relevant = subs.flatMap((s) => {
      const contestId = s.problem.contestId ?? s.contestId;
      const problemId = contestId && rowOf.get(cfProblemKey(contestId, s.problem.index));
      const sentAt = new Date(s.creationTimeSeconds * 1000);
      const inTime = s.creationTimeSeconds >= Math.floor(startedAt.getTime() / 1000) && sentAt <= endsAt;
      return problemId && inTime ? [{ problemId, playerId: player.id, cfId: s.id, verdict: s.verdict, sentAt }] : [];
    });
    const pending = relevant.some((s) => PENDING.has(s.verdict));
    await prisma.teamDuelSubmission.createMany({
      data: relevant
        .filter((s) => !PENDING.has(s.verdict) && !NOT_A_TRY.has(s.verdict as string))
        .map(({ verdict, ...s }) => ({ ...s, ok: verdict === "OK" })),
      skipDuplicates: true,
    });
    if (!pending || asked.getTime() > endsAt.getTime() + VERDICT_WAIT_MS) {
      await prisma.teamDuelPlayer.updateMany({
        where: { id: player.id, OR: [{ checkedAt: null }, { checkedAt: { lt: asked } }] },
        data: { checkedAt: asked },
      });
    }
  }
  await withDuel(duelId, (tx) => settle(tx, duelId));
}

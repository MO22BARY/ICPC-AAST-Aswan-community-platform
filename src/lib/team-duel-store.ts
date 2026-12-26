// src/lib/team-duel-store.ts
// Server-side reads and writes behind /api/team-duels.
import type { Prisma, TeamDuel } from "@prisma/client";
import { DuelError, loadProblems, ownList, pickRandom, readTries } from "@/lib/duel-problems";
import {
  freezeFor,
  freezesAt,
  judgeDuel,
  SETTLE_MS,
  type DuelJudgeInput,
  type TeamDuelRulesKey,
} from "@/lib/duel-rules";
import type { DuelSettings } from "@/lib/duel-settings";
import { holdPlayers } from "@/lib/duel-store";
import { fairSpacing } from "@/lib/codeforces-turns";
import { prisma } from "@/lib/prisma";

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

function judgeInput(duel: FullDuel, now = Date.now()): DuelJudgeInput | null {
  if (!duel.startedAt || !duel.endsAt) return null;
  return {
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
    minutesPerProblem: duel.minutesPerProblem,
    now,
  };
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
  const now = Date.now();
  const running = duel.status === "ACTIVE";
  const mine = duel.players.find((p) => p.userId === userId);
  const input = judgeInput(duel, now);
  const seen =
    input && freezeFor(input, running ? freezesAt({ ...duel, mode: duel.rules }) : null, mine?.team ?? null);
  const verdict = seen && judgeDuel(seen.input);
  const expired = duel.status === "LOBBY" && duel.createdAt < lobbyOpenSince();
  return {
    /** The server's clock: the countdown never trusts the viewer's. */
    now: new Date(now),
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
    avoidTags: duel.avoidTags,
    sinceYear: duel.sinceYear,
    minutesPerProblem: duel.minutesPerProblem,
    freezeMinutes: duel.freezeMinutes,
    /** Whether the host brought the problems; which ones is told when the duel starts. */
    ownList: duel.customProblems.length > 0,
    frozen: seen?.frozen ?? false,
    /** Tries after the freeze that this viewer only sees as sent, by "team:problem". */
    hidden: seen?.hidden ?? {},
    /** Sprint: which problem is being played and when it gives way to the next. */
    opened: verdict?.opened ?? 0,
    settling: (running && verdict?.settling) || false,
    closesAt: running && verdict?.closesAt ? new Date(verdict.closesAt) : null,
    startedAt: duel.startedAt,
    endsAt: duel.endsAt,
    winnerTeam: duel.winnerTeam,
    ending: duel.status === "COMPLETED" ? (verdict?.ending ?? null) : null,
    hostName: duel.host?.name ?? null,
    isHost: duel.hostId === userId,
    startBlock: startBlock(duel),
    me: mine?.id ?? null,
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
    problems: duel.problems.map(({ id, order, points, problemId, name, rating, url }, i) =>
      // A sprint shows one problem at a time.
      !running || !verdict || i < verdict.opened
        ? { id, order, points, open: true, problemId, name, rating, url }
        : { id, order, points, open: false, problemId: "", name: "", rating: null, url: "" }
    ),
    standings: verdict?.standings ?? [],
  };
};

export type TeamDuelView = ReturnType<typeof view>;

export async function readTeamDuel(duelId: string, userId: string): Promise<TeamDuelView> {
  const duel = await prisma.teamDuel.findUnique({ where: { id: duelId }, include: DUEL_INCLUDE });
  if (!duel) throw new DuelError("This team duel does not exist.", 404);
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
  const finished = rows.filter((d) => d.status === "COMPLETED");
  // The last few results of everybody, and the viewer's own latest one.
  const listed = new Set([...finished.slice(0, 5), finished.find((d) => d.players.some((p) => p.userId === userId))]);
  return rows
    .filter((d) => d.status !== "COMPLETED" || listed.has(d))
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
      ownList: d.customProblems.length > 0,
      hostName: d.host?.name ?? null,
      completedAt: d.completedAt,
      joined: d.players.length,
      mine: d.players.some((p) => p.userId === userId && !p.leftAt),
      myTeam: d.players.find((p) => p.userId === userId)?.team ?? null,
    }));
}

export type TeamDuelListItem = Awaited<ReturnType<typeof listTeamDuels>>[number];

async function requireHandle(userId: string): Promise<string> {
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isVerified: true, cfHandle: true } });
  if (!me?.isVerified || !me.cfHandle) {
    throw new DuelError("Verify your Codeforces handle in Settings first.", 403);
  }
  return me.cfHandle;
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
  if (other) throw new DuelError("You are already in another team duel. Leave it first.");
}

export interface TeamDuelSettings extends DuelSettings {
  rules: TeamDuelRulesKey;
  teams: number;
  teamSize: number;
}

export async function createTeamDuel(hostId: string, settings: TeamDuelSettings): Promise<string> {
  const handle = await requireHandle(hostId);
  // A list somebody typed is checked now, while it can still be changed.
  if (settings.customProblems.length) {
    const source = await loadProblems(null, [handle]);
    ownList(settings.customProblems, source.pool);
    const known = settings.customProblems.find((id) => source.solved[0].has(id));
    if (known) throw new DuelError(`You have already solved ${known}.`, 422);
  }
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
      if (!duel) throw new DuelError("This team duel does not exist.", 404);
      return work(tx, duel);
    },
    { timeout: 15_000 }
  );
}

function requireLobby(duel: TeamDuel) {
  if (duel.status === "LOBBY" && duel.createdAt >= lobbyOpenSince()) return;
  throw new DuelError(duel.status === "ACTIVE" ? "This duel has already started." : "This lobby is closed.");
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
    if (!duel) throw new DuelError("This team duel does not exist.", 404);
    requireLobby(duel);
    if (team < 0 || team >= duel.teams) throw new DuelError("There is no such team.", 400);
    const mine = duel.players.find((p) => p.userId === userId);
    if (mine?.team === team) return;
    if (duel.players.filter((p) => p.team === team).length >= duel.teamSize) {
      throw new DuelError("That team is full.");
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
    if (!mine) throw new DuelError("Join a team first.", 403);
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
    if (player?.userId === duel.hostId) throw new DuelError("The host stays. Close the lobby instead.");
    if (player) await tx.teamDuelPlayer.delete({ where: { id: playerId } });
  });
}

/** Closes a duel without a result. */
export async function cancelTeamDuel(duelId: string) {
  const { count } = await prisma.teamDuel.updateMany({
    where: { id: duelId, status: { in: ["LOBBY", "ACTIVE"] } },
    data: { status: "CANCELLED", completedAt: new Date() },
  });
  if (!count) throw new DuelError("This duel has already ended.");
}

export async function hostOf(duelId: string): Promise<string | null> {
  const duel = await prisma.teamDuel.findUnique({ where: { id: duelId }, select: { hostId: true } });
  if (!duel) throw new DuelError("This team duel does not exist.", 404);
  return duel.hostId;
}

export async function startTeamDuel(duelId: string) {
  const duel = await prisma.teamDuel.findUnique({ where: { id: duelId }, include: DUEL_INCLUDE });
  if (!duel) throw new DuelError("This team duel does not exist.", 404);
  const block = startBlock(duel);
  if (block) throw new DuelError(block);
  const unlinked = duel.players.find((p) => !p.user.isVerified || !p.user.cfHandle);
  if (unlinked) throw new DuelError(`${unlinked.user.name} has no verified Codeforces handle any more.`);

  const source = await loadProblems(
    duel.sinceYear,
    duel.players.map((p) => p.user.cfHandle as string)
  );
  let picked;
  if (duel.customProblems.length) {
    picked = ownList(duel.customProblems, source.pool);
    // The person is named and not the problem: the others are still not to know it.
    const knows = duel.players.find((_, i) => duel.customProblems.some((id) => source.solved[i].has(id)));
    if (knows) {
      throw new DuelError(
        `${knows.user.name} has already solved a problem on the host's list. Play without them, or open a lobby with another list.`,
        422
      );
    }
  } else {
    picked = pickRandom(duel, source);
  }

  await withDuel(duelId, async (tx, now) => {
    // Somebody else's press got here first.
    if (now.status !== "LOBBY") return;
    const seats = await tx.teamDuelPlayer.findMany({ where: { duelId } });
    const same =
      seats.length === duel.players.length && seats.every((s) => s.ready && duel.players.some((p) => p.id === s.id));
    if (!same) throw new DuelError("The teams changed while the problems were picked. Start again.");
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
/** Closes the duel once the judge says it is over. Call it while holding the duel's row. */
async function settle(tx: Prisma.TransactionClient, duelId: string) {
  const duel = await tx.teamDuel.findUniqueOrThrow({ where: { id: duelId }, include: DUEL_INCLUDE });
  const input = duel.status === "ACTIVE" ? judgeInput(duel) : null;
  const verdict = input && judgeDuel(input);
  if (!verdict?.over) return;
  await tx.teamDuel.update({
    where: { id: duelId },
    data: { status: "COMPLETED", completedAt: new Date(), winnerTeam: verdict.winner },
  });
}

/** Reads new submissions. Every viewer calls this; one gets through every few seconds. */
export async function syncTeamDuel(duelId: string) {
  const now = new Date();
  const running = await prisma.teamDuel.findFirst({
    where: { id: duelId, status: "ACTIVE" },
    select: { endsAt: true, _count: { select: { players: { where: { leftAt: null } } } } },
  });
  if (!running?.endsAt) return;
  const spacing = await fairSpacing({
    least: SYNC_SPACING_MS,
    reads: Math.min(HANDLES_PER_SYNC, running._count.players),
    players: running._count.players,
    timeIsUp: now > running.endsAt,
  });
  const turn = await prisma.teamDuel.updateMany({
    where: {
      id: duelId,
      status: "ACTIVE",
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: new Date(now.getTime() - spacing) } }],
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

  for (const player of waiting) {
    let read;
    try {
      read = await readTries(player.user.cfHandle, duel.problems, startedAt, endsAt);
    } catch (err) {
      // The next turn asks again.
      console.warn("[team-duels] Codeforces did not answer:", err);
      continue;
    }
    await prisma.teamDuelSubmission.createMany({
      data: read.tries.map((t) => ({ ...t, playerId: player.id })),
      skipDuplicates: true,
    });
    if (read.checkedAt) {
      await prisma.teamDuelPlayer.updateMany({
        where: { id: player.id, OR: [{ checkedAt: null }, { checkedAt: { lt: read.checkedAt } }] },
        data: { checkedAt: read.checkedAt },
      });
    }
  }
  await withDuel(duelId, (tx) => settle(tx, duelId));
}

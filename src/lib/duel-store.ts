// src/lib/duel-store.ts
// Server-side reads and writes behind /api/duels.
import { Prisma } from "@prisma/client";
import {
  DuelError,
  findProblem,
  loadProblems,
  ownList,
  pickRandom,
  readTries,
} from "@/lib/duel-problems";
import { fairSpacing } from "@/lib/codeforces-turns";
import { computeDuelElo } from "@/lib/duel-rank";
import {
  everySolveCounts,
  freezeFor,
  freezesAt,
  judgeDuel,
  LOBBY_HOURS,
  parseProblemId,
  type DuelJudgeInput,
  type DuelRulesKey,
} from "@/lib/duel-rules";
import type { DuelSettings } from "@/lib/duel-settings";
import { duelEnding } from "@/lib/duels";
import { prisma } from "@/lib/prisma";
import { awardDuelXp } from "@/lib/xp-engine";

/**
 * Holds these players' rows until the transaction ends, so two requests that would each
 * put the same person in a duel are handled one after the other. Always in id order:
 * two duels between the same pair cannot lock each other out.
 */
export async function holdPlayers(tx: Prisma.TransactionClient, ids: string[]) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR NO KEY UPDATE`;
}

/**
 * Moves both duel ratings for a finished duel (no winner = draw) and returns the changes
 * to store on it. Call it after `holdPlayers`, so it starts from the ratings as they are now.
 */
export async function moveDuelRatings(
  tx: Prisma.TransactionClient,
  { challengerId, opponentId, winnerId }: { challengerId: string; opponentId: string; winnerId: string | null }
) {
  const players = await tx.user.findMany({
    where: { id: { in: [challengerId, opponentId] } },
    select: { id: true, duelRating: true, duelMaxRating: true },
  });
  const rated = (id: string) => players.find((p) => p.id === id);
  const elo = computeDuelElo({
    challengerRating: rated(challengerId)?.duelRating,
    opponentRating: rated(opponentId)?.duelRating,
    outcome: winnerId === challengerId ? 1 : winnerId === opponentId ? 0 : 0.5,
  });
  for (const [id, after] of [
    [challengerId, elo.challengerAfter],
    [opponentId, elo.opponentAfter],
  ] as const) {
    await tx.user.update({
      where: { id },
      data: { duelRating: after, duelMaxRating: Math.max(rated(id)?.duelMaxRating ?? 0, after) },
    });
  }
  return { challengerDelta: elo.challengerDelta, opponentDelta: elo.opponentDelta };
}

const PLAYER_SELECT = {
  id: true,
  username: true,
  name: true,
  cfHandle: true,
  cfRating: true,
  duelRating: true,
  titleColor: true,
} as const;

export const DUEL_INCLUDE = {
  challenger: { select: PLAYER_SELECT },
  opponent: { select: PLAYER_SELECT },
  winner: { select: PLAYER_SELECT },
  problems: { orderBy: { order: "asc" }, include: { submissions: true } },
} as const satisfies Prisma.DuelInclude;

type FullDuel = Prisma.DuelGetPayload<{ include: typeof DUEL_INCLUDE }>;

/** The judge knows sides: 0 is the challenger, 1 the opponent. */
function judgeInput(duel: FullDuel, now: number, checkedAt: number | null = null): DuelJudgeInput | null {
  if (!duel.startedAt || !duel.endsAt || !duel.opponentId) return null;
  return {
    rules: duel.mode,
    teams: 2,
    problems: duel.problems.map((p) => ({
      id: p.id,
      points: p.points,
      team: p.forId === null ? null : p.forId === duel.challengerId ? 0 : 1,
    })),
    submissions: duel.problems.flatMap((p) =>
      p.submissions.map((s) => ({ ...s, playerId: s.userId, sentAt: s.sentAt.getTime() }))
    ),
    players: [duel.challengerId, duel.opponentId].map((id, team) => ({ id, team, leftAt: null, checkedAt })),
    startedAt: duel.startedAt.getTime(),
    endsAt: duel.endsAt.getTime(),
    minutesPerProblem: duel.minutesPerProblem,
    now,
  };
}

/** One player's box on one problem. */
export interface DuelCell {
  wrong: number;
  /** Minutes from the start to the solve; null while unsolved. */
  minute: number | null;
  /** False when the rival had locked the problem first. */
  counts: boolean;
  /** Tries sent after the freeze, whose verdicts this viewer does not see yet. */
  hidden: number;
}

/** A duel as one visitor may see it: unopened problems, own lists, picks and a frozen score stay hidden. */
export function presentDuel(duel: FullDuel, viewerId: string, now = Date.now()) {
  const { problems, customProblems, challengerPick: _secret, ...rest } = duel;
  const running = duel.status === "ACTIVE";
  const input = judgeInput(duel, now);
  const side = viewerId === duel.challengerId ? 0 : viewerId === duel.opponentId ? 1 : null;
  const freeze = running ? freezesAt(duel) : null;
  const seen = input && freezeFor(input, freeze, side);
  const verdict = seen && judgeDuel(seen.input);
  // Duels from before submissions were kept have only the solver on the problem.
  const kept = problems.some((p) => p.submissions.length > 0);
  const minuteOf = (at: number) => Math.max(0, Math.floor((at - (duel.startedAt?.getTime() ?? at)) / 60_000));

  const cellOf = (p: FullDuel["problems"][number], who: 0 | 1): DuelCell | null => {
    if (p.forId && p.forId !== (who === 0 ? duel.challengerId : duel.opponentId)) return null;
    const hidden = seen?.hidden[`${who}:${p.id}`] ?? 0;
    const cell = kept ? verdict?.standings.find((row) => row.team === who)?.cells[p.id] : undefined;
    if (cell) {
      return { wrong: cell.wrong, minute: cell.solvedAt === null ? null : minuteOf(cell.solvedAt), counts: cell.counts, hidden };
    }
    const mine = p.solvedById !== null && p.solvedById === (who === 0 ? duel.challengerId : duel.opponentId);
    return {
      wrong: hidden ? 0 : who === 0 ? p.challengerAttempts : p.opponentAttempts,
      minute: mine && p.solvedAt ? minuteOf(p.solvedAt.getTime()) : null,
      counts: true,
      hidden,
    };
  };

  const shown = problems.map(({ submissions: _raw, ...p }, i) => {
    // A sprint shows one problem at a time.
    const open = !running || !verdict || i < verdict.opened;
    return {
      id: p.id,
      order: p.order,
      points: p.points,
      forId: p.forId,
      open,
      problemId: open ? p.problemId : "",
      name: open ? p.name : "",
      rating: open ? p.rating : null,
      problemUrl: open ? p.problemUrl : "",
      cells: [cellOf(problems[i], 0), cellOf(problems[i], 1)] as const,
    };
  });
  const standing = (who: 0 | 1) => (kept || running ? verdict?.standings.find((row) => row.team === who) : undefined);
  const solved = ([0, 1] as const).map((who) => shown.filter((p) => p.cells[who]?.minute != null && p.cells[who]?.counts).length);
  const score = (who: 0 | 1, stored: number) =>
    running && kept ? (everySolveCounts(duel.mode) ? standing(who)?.solved : standing(who)?.points) ?? 0 : stored;

  return {
    ...rest,
    now: new Date(now),
    /** Whether the host brought the problems; which ones is told when the duel starts. */
    ownList: customProblems.length > 0,
    challengerScore: score(0, duel.challengerScore),
    opponentScore: score(1, duel.opponentScore),
    solved,
    /** ICPC minutes, wrong tries included; null when the rules do not count them. */
    penalty: everySolveCounts(duel.mode) ? [standing(0)?.penalty ?? 0, standing(1)?.penalty ?? 0] : null,
    frozen: seen?.frozen ?? false,
    /** Sprint: which problem is being played and when it gives way to the next. */
    opened: verdict?.opened ?? 0,
    // A frozen score hides what the rival solved, so nothing looks decided on it.
    settling: (running && !seen?.frozen && verdict?.settling) || false,
    closesAt: running && verdict?.closesAt ? new Date(verdict.closesAt) : null,
    ending: duel.status === "COMPLETED" ? duelEnding(duel) : null,
    problems: shown,
  };
}

export type DuelView = ReturnType<typeof presentDuel>;

/** Whatever was posted before this and not started since is no longer open. */
export const lobbyOpenSince = () => new Date(Date.now() - LOBBY_HOURS * 60 * 60_000);

const lead = (name: string) => name.trim().split(/\s+/)[0];

async function requirePlayer(userId: string, message: string, status: number) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, cfHandle: true, isVerified: true } });
  if (!user?.isVerified || !user.cfHandle) throw new DuelError(message, status);
  return { ...user, cfHandle: user.cfHandle };
}

/** Reads a freestyle pick and makes sure it is a rated problem inside the duel's range. */
function readPick(text: string | null | undefined, range: { ratingMin: number; ratingMax: number }, source: Awaited<ReturnType<typeof loadProblems>>) {
  const id = parseProblemId(text ?? "");
  if (!id) throw new DuelError("Choose the problem you set for your rival, such as 1900A.", 400);
  const problem = findProblem(source.pool, id);
  if (!problem) throw new DuelError(`Codeforces has no problem ${id}.`, 422);
  if (!problem.rating || problem.rating < range.ratingMin || problem.rating > range.ratingMax) {
    throw new DuelError(
      `${id} is ${problem.rating ? `rated ${problem.rating}` : "not rated"}. Choose one rated ${range.ratingMin}–${range.ratingMax}.`,
      422
    );
  }
  return { id, problem };
}

export async function createDuel(
  challengerId: string,
  opponentId: string | null,
  mode: DuelRulesKey,
  settings: DuelSettings,
  pick: string | null
) {
  if (opponentId === challengerId) throw new DuelError("You cannot challenge yourself.", 400);
  const me = await requirePlayer(challengerId, "Verify your Codeforces handle in Settings before creating a duel.", 403);
  const rival = opponentId
    ? await requirePlayer(opponentId, "That opponent does not have a verified Codeforces handle.", 400)
    : null;

  // Problems somebody chose are checked now, while they can still be changed.
  let challengerPick: string | null = null;
  if (settings.customProblems.length || mode === "FREESTYLE") {
    const players = rival ? [me, rival] : [me];
    const source = await loadProblems(settings.sinceYear, players.map((p) => p.cfHandle));
    ownList(settings.customProblems, source.pool);
    for (const id of settings.customProblems) {
      const who = players[source.solved.findIndex((s) => s.has(id))];
      if (who) throw new DuelError(`${who === me ? "You have" : `${lead(who.name)} has`} already solved ${id}.`, 422);
    }
    if (mode === "FREESTYLE") {
      challengerPick = readPick(pick, settings, source).id;
      if (rival && source.solved[1].has(challengerPick)) {
        throw new DuelError(`${lead(rival.name)} has already solved ${challengerPick}. Set another problem.`, 422);
      }
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    await holdPlayers(tx, [challengerId]);
    const existing = await tx.duel.findFirst({
      where: {
        OR: [
          { status: "WAITING", challengerId, createdAt: { gte: lobbyOpenSince() } },
          { status: "ACTIVE", OR: [{ challengerId }, { opponentId: challengerId }] },
        ],
      },
      select: { id: true },
    });
    if (existing) throw new DuelError("Finish or cancel your current duel before starting a new one.");
    return tx.duel.create({
      data: {
        ...settings,
        mode,
        challengerId,
        opponentId,
        challengerPick,
        // Somebody knows a problem beforehand, so neither rating nor XP can hang on it.
        rated: settings.customProblems.length === 0 && mode !== "FREESTYLE",
      },
      include: DUEL_INCLUDE,
    });
  });
  return presentDuel(created, challengerId);
}

/** Accepts a waiting duel: the problems are picked and the clock starts for both. */
export async function acceptDuel(duelId: string, userId: string, pick: string | null) {
  const me = await requirePlayer(userId, "Verify your Codeforces handle in Settings before accepting a duel.", 403);
  const duel = await prisma.duel.findUnique({ where: { id: duelId }, include: { challenger: { select: PLAYER_SELECT } } });
  if (!duel) throw new DuelError("Duel not found.", 404);
  if (duel.status !== "WAITING" || duel.createdAt < lobbyOpenSince()) {
    throw new DuelError("This duel is no longer open.");
  }
  if (duel.challengerId === userId) throw new DuelError("You cannot accept your own duel.", 400);
  if (duel.opponentId && duel.opponentId !== userId) {
    throw new DuelError("This challenge was sent to a specific trainee.", 403);
  }
  if (!duel.challenger.cfHandle) throw new DuelError("Challenger no longer has a verified Codeforces handle.", 400);

  const source = await loadProblems(duel.sinceYear, [duel.challenger.cfHandle, me.cfHandle]);
  let picked: (ReturnType<typeof ownList>[number] & { forId?: string })[];
  if (duel.customProblems.length) {
    picked = ownList(duel.customProblems, source.pool);
    // Naming the problem would give the list away before the start.
    if (picked.some((p) => source.solved[1].has(p.problemId))) {
      throw new DuelError("You have already solved a problem on the host's list, so this duel would not be fair.", 422);
    }
    if (picked.some((p) => source.solved[0].has(p.problemId))) {
      throw new DuelError(`${lead(duel.challenger.name)} has solved a problem on this list since posting it.`, 422);
    }
  } else if (duel.mode === "FREESTYLE") {
    const mine = readPick(pick, duel, source);
    if (source.solved[0].has(mine.id)) {
      throw new DuelError(`${lead(duel.challenger.name)} has already solved ${mine.id}. Set another problem.`, 422);
    }
    const shared = pickRandom(duel, source, [mine.id, duel.challengerPick ?? ""]);
    const set = duel.challengerPick ? findProblem(source.pool, duel.challengerPick) : undefined;
    // The host could not know what an open-lobby rival had solved: a random problem takes its place.
    const forMe =
      set && !source.solved[1].has(duel.challengerPick as string)
        ? ownList([duel.challengerPick as string], source.pool)
        : pickRandom({ ...duel, problemCount: 1 }, source, [mine.id, ...shared.map((p) => p.problemId)]);
    picked = [
      ...shared,
      { ...forMe[0], forId: userId },
      { ...ownList([mine.id], source.pool)[0], forId: duel.challengerId },
    ].map((p, order) => ({ ...p, order, points: 100 }));
  } else {
    picked = pickRandom(duel, source);
  }

  const startedAt = new Date();
  const started = await prisma.$transaction(async (tx) => {
    const players = [userId, duel.challengerId];
    await holdPlayers(tx, players);
    const busy = await tx.duel.findFirst({
      where: { status: "ACTIVE", OR: [{ challengerId: { in: players } }, { opponentId: { in: players } }] },
      select: { challengerId: true, opponentId: true },
    });
    if (busy) {
      const mine = busy.challengerId === userId || busy.opponentId === userId;
      throw new DuelError(
        mine ? "Finish your active duel before accepting another." : "The challenger is already playing another duel."
      );
    }
    const claim = await tx.duel.updateMany({
      where: { id: duelId, status: "WAITING" },
      data: {
        opponentId: userId,
        status: "ACTIVE",
        startedAt,
        endsAt: new Date(startedAt.getTime() + duel.durationMinutes * 60_000),
      },
    });
    if (!claim.count) throw new DuelError("Duel was already accepted or cancelled.");
    // Their own open challenges close: nobody can be pulled into a second duel.
    await tx.duel.updateMany({
      where: { status: "WAITING", challengerId: { in: players } },
      data: { status: "CANCELLED", completedAt: startedAt },
    });
    await tx.duelProblem.createMany({ data: picked.map((p) => ({ ...p, duelId })) });
    return tx.duel.findUniqueOrThrow({ where: { id: duelId }, include: DUEL_INCLUDE });
  });
  return presentDuel(started, userId);
}

const SYNC_SPACING_MS = 8_000;
/** Once the time is up both players wait for the result, so the last readings come faster. */
const LAST_SPACING_MS = 4_000;
const PLAYERS = 2;

/** Reads what both players sent and closes the duel once the judge says it is over. */
export async function syncDuel(duelId: string, viewerId: string) {
  const before = await prisma.duel.findUnique({ where: { id: duelId }, include: DUEL_INCLUDE });
  if (!before) throw new DuelError("Duel not found.", 404);
  const { opponent, challenger, startedAt, endsAt } = before;
  const unchanged = { duel: presentDuel(before, viewerId), newlySolvedCount: 0, completed: before.status === "COMPLETED", justEnded: false, checked: false };
  if (before.status !== "ACTIVE" || !opponent || !startedAt || !endsAt) return unchanged;
  if (!challenger.cfHandle || !opponent.cfHandle) {
    throw new DuelError("Both players must have linked Codeforces handles.", 400);
  }

  const now = new Date();
  const spacing = await fairSpacing({
    least: now > endsAt ? LAST_SPACING_MS : SYNC_SPACING_MS,
    reads: PLAYERS,
    players: PLAYERS,
    timeIsUp: now > endsAt,
  });
  // Both players' pages ask; one of them gets through.
  const turn = await prisma.duel.updateMany({
    where: {
      id: duelId,
      status: "ACTIVE",
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: new Date(now.getTime() - spacing) } }],
    },
    data: { lastSyncedAt: now },
  });
  if (!turn.count) return unchanged;

  let reads;
  try {
    reads = await Promise.all(
      [challenger, opponent].map(async ({ id, cfHandle }) => ({
        userId: id,
        ...(await readTries(
          cfHandle,
          before.problems.filter((p) => !p.forId || p.forId === id),
          startedAt,
          endsAt
        )),
      }))
    );
  } catch (err) {
    console.warn("[duels] Codeforces did not answer:", err);
    throw new DuelError("Codeforces is not answering. Trying again soon.", 502);
  }
  const checkedAt = Math.min(...reads.map((r) => r.checkedAt?.getTime() ?? 0));

  const done = await prisma.$transaction(async (tx) => {
    // The duel is settled once, from the ratings as they stand now, and never after
    // somebody gave it up.
    await holdPlayers(tx, [challenger.id, opponent.id]);
    await tx.duelSubmission.createMany({
      data: reads.flatMap(({ userId, tries }) => tries.map((t) => ({ ...t, userId }))),
      skipDuplicates: true,
    });
    const duel = await tx.duel.findUniqueOrThrow({ where: { id: duelId }, include: DUEL_INCLUDE });
    const input = judgeInput(duel, Date.now(), checkedAt);
    if (duel.status !== "ACTIVE" || !input) return { duel, over: false, winnerId: null };

    const verdict = judgeDuel(input);
    const row = (side: number) => verdict.standings.find((s) => s.team === side)!;
    const score = (side: number) => (everySolveCounts(duel.mode) ? row(side).solved : row(side).points);
    const winnerId = verdict.winner === null ? null : [challenger.id, opponent.id][verdict.winner];
    const deltas =
      verdict.over && duel.rated
        ? await moveDuelRatings(tx, { challengerId: challenger.id, opponentId: opponent.id, winnerId })
        : {};
    const updated = await tx.duel.update({
      where: { id: duelId },
      data: {
        challengerScore: score(0),
        opponentScore: score(1),
        ...(verdict.over
          ? {
              status: "COMPLETED",
              winnerId,
              completedAt: new Date(),
              ending: verdict.ending === "time" ? "time" : "points",
              ...deltas,
            }
          : {}),
      },
      include: DUEL_INCLUDE,
    });
    return { duel: updated, over: verdict.over, winnerId };
  });

  if (done.over && done.duel.rated) {
    await Promise.all(
      [
        [challenger, opponent],
        [opponent, challenger],
      ].map(([player, rival]) =>
        awardDuelXp({
          userId: player.id,
          opponentId: rival.id,
          opponentLabel: rival.username,
          duelId,
          won: done.winnerId === player.id,
          mode: before.mode,
        })
      )
    );
  }
  const after = presentDuel(done.duel, viewerId);
  const visible = (d: DuelView) => d.solved[0] + d.solved[1];
  return {
    duel: after,
    newlySolvedCount: Math.max(0, visible(after) - visible(unchanged.duel)),
    completed: done.duel.status === "COMPLETED",
    justEnded: done.over,
    checked: true,
  };
}

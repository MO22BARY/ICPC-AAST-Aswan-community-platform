// src/lib/champions-store.ts
// Server-side reads and writes behind /api/champions.
import { randomInt } from "node:crypto";
import { Prisma, type ChampionsEdition } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  championsFormat,
  cutPots,
  drawLeague,
  drawSteps,
  seedEntries,
  shuffle,
  stageAt,
  validSettings,
  type LeagueSettings,
} from "@/lib/champions-league";
import { READY_MS } from "@/lib/champions-match";
import { cairoDateString, labDayRangeUtc } from "@/lib/server-time";

/** A refusal the visitor should read, with its HTTP status. */
export class ChampionsError extends Error {
  constructor(
    message: string,
    readonly status = 409
  ) {
    super(message);
  }
}

export const secureRandom = () => randomInt(2 ** 47) / 2 ** 47;

const ENTRY_INCLUDE = {
  user: { select: { id: true, username: true, name: true, cfHandle: true, totalXp: true, squad: { select: { name: true } } } },
} as const;

export async function currentEdition(db: Prisma.TransactionClient = prisma) {
  return db.championsEdition.findFirst({
    where: { status: { not: "CANCELLED" } },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Runs a write while holding the edition's row, so two people taking the last place,
 * or two hosts starting the draw, are handled one after the other.
 */
async function withOpenEdition<T>(
  work: (tx: Prisma.TransactionClient, edition: ChampionsEdition) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const found = await currentEdition(tx);
    if (!found) throw new ChampionsError("No Champions League is open right now.", 404);
    await tx.$queryRaw`SELECT id FROM "ChampionsEdition" WHERE id = ${found.id} FOR UPDATE`;
    const edition = await tx.championsEdition.findUniqueOrThrow({ where: { id: found.id } });
    if (edition.status !== "REGISTRATION") {
      throw new ChampionsError("Registration is closed: the draw has already been held.");
    }
    return work(tx, edition);
  }, { timeout: 15_000 });
}

export async function readChampions(userId: string) {
  const [edition, me] = await Promise.all([
    prisma.championsEdition.findFirst({
      where: { status: { not: "CANCELLED" } },
      orderBy: { createdAt: "desc" },
      include: {
        entries: { include: ENTRY_INCLUDE },
        matches: {
          include: { problems: { orderBy: { order: "asc" } } },
          orderBy: [{ round: "asc" }, { slot: "asc" }, { homeId: "asc" }],
        },
      },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { isVerified: true, cfHandle: true } }),
  ]);

  // What has not been revealed on stage never leaves the server, for the host either.
  const live = edition?.status === "DRAWING" ? stageAt(edition.drawStep) : null;
  const shown = new Set(
    (edition?.entries ?? [])
      .filter((e) => !live || (e.drawOrder !== null && e.drawOrder < live.opponentsOut))
      .map((e) => e.id)
  );

  const entries = seedEntries(
    (edition?.entries ?? []).map((e) => ({
      id: e.id,
      userId: e.userId,
      username: e.user.username,
      name: e.user.name,
      cfHandle: e.user.cfHandle,
      group: e.user.squad?.name ?? null,
      xp: e.user.totalXp,
      seed: e.seed,
      pot: e.pot,
      slot: e.slot,
      drawOrder: live && e.drawOrder !== null && e.drawOrder >= live.ballsOpen ? null : e.drawOrder,
    }))
  );

  const now = new Date();
  const fresh = (at: Date | null) => at !== null && now.getTime() - at.getTime() < READY_MS;
  const matches = (edition?.matches ?? []).map((m) => ({
    id: m.id,
    round: m.round,
    matchday: edition?.calendarAt ? m.matchday : null,
    slot: m.slot,
    homeId: m.homeId,
    awayId: m.awayId,
    status: m.status,
    period: m.period,
    playBy: m.playBy,
    topic: m.topic,
    homeReady: m.status === "SCHEDULED" && fresh(m.homeReadyAt),
    awayReady: m.status === "SCHEDULED" && fresh(m.awayReadyAt),
    startedAt: m.startedAt,
    endsAt: m.endsAt,
    checkedAt: m.checkedAt,
    homeGoals: m.homeGoals,
    awayGoals: m.awayGoals,
    homePens: m.homePens,
    awayPens: m.awayPens,
    homeCards: m.homeCards,
    awayCards: m.awayCards,
    winnerId: m.winnerId,
    decidedBy: m.decidedBy,
    problems: m.problems.map(({ id, period, name, rating, url, scorerId, scoredAt }) => ({
      id,
      period,
      name,
      rating,
      url,
      scorerId,
      scoredAt,
    })),
  }));

  return {
    /** The server's clock: match clocks never trust the viewer's. */
    now,
    verified: Boolean(me?.isVerified && me.cfHandle),
    myEntryId: entries.find((e) => e.userId === userId)?.id ?? null,
    edition: edition && {
      id: edition.id,
      title: edition.title,
      players: edition.players,
      matchesEach: edition.matchesEach,
      bracket: edition.bracket,
      playoffs: edition.playoffs,
      matchProblems: edition.matchProblems,
      matchMinutes: edition.matchMinutes,
      roundDays: edition.roundDays,
      status: edition.status,
      drawStep: edition.drawStep,
      calendarPublished: edition.calendarAt !== null,
      entries,
      ratingMin: edition.ratingMin,
      ratingMax: edition.ratingMax,
      matches: matches.filter((m) => m.round === "LEAGUE" && (shown.has(m.homeId) || shown.has(m.awayId))),
      knockouts: matches.filter((m) => m.round !== "LEAGUE"),
    },
  };
}

export type ChampionsState = Awaited<ReturnType<typeof readChampions>>;
export type ChampionsEditionView = NonNullable<ChampionsState["edition"]>;
export type ChampionsEntryView = ChampionsEditionView["entries"][number];
/** JSON turns the dates into strings on the way to the browser. */
export type ChampionsMatchView = ChampionsEditionView["matches"][number];

/** Everything the host decides before the draw. */
export interface EditionSettings extends LeagueSettings {
  title: string;
  matchProblems: number;
  matchMinutes: number;
  roundDays: number;
  ratingMin: number;
  ratingMax: number;
}

function checkSettings(settings: EditionSettings) {
  if (!validSettings(settings)) {
    throw new ChampionsError(`${settings.players} players cannot play that league. Pick one of the options shown.`, 400);
  }
  if (settings.ratingMin > settings.ratingMax) {
    throw new ChampionsError("The rating range is upside down.", 400);
  }
}

export async function openEdition(hostId: string, settings: EditionSettings) {
  checkSettings(settings);
  await prisma.$transaction(async (tx) => {
    // One edition at a time, even when two hosts press the button together.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('champions-edition'))`;
    const current = await currentEdition(tx);
    const over =
      !current ||
      (await tx.championsMatch.count({ where: { editionId: current.id, round: "FINAL", status: "FINISHED" } })) > 0;
    if (!over) throw new ChampionsError("An edition is already open. Cancel it before opening another.");
    await tx.championsEdition.create({ data: { ...settings, createdById: hostId } });
  });
}

/** Reshapes the league while people are still joining. */
export async function configureEdition(settings: EditionSettings) {
  checkSettings(settings);
  await withOpenEdition(async (tx, edition) => {
    const joined = await tx.championsEntry.count({ where: { editionId: edition.id } });
    if (settings.players < joined) {
      throw new ChampionsError(`${joined} players have joined already. Remove some first.`);
    }
    await tx.championsEdition.update({ where: { id: edition.id }, data: settings });
  });
}

/** Cancelling keeps the rows: the edition is hidden, not erased. */
export async function cancelEdition(editionId: string) {
  const { count } = await prisma.championsEdition.updateMany({
    where: { id: editionId, status: { not: "CANCELLED" } },
    data: { status: "CANCELLED" },
  });
  if (!count) throw new ChampionsError("That edition is not open.", 404);
}

export async function joinEdition(userId: string) {
  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: { isVerified: true, cfHandle: true },
  });
  if (!me?.isVerified || !me.cfHandle) {
    throw new ChampionsError("Verify your Codeforces handle in Settings first.", 403);
  }
  await withOpenEdition(async (tx, edition) => {
    const entries = await tx.championsEntry.findMany({
      where: { editionId: edition.id },
      select: { userId: true },
    });
    if (entries.some((e) => e.userId === userId)) return;
    if (entries.length >= edition.players) {
      throw new ChampionsError(`All ${edition.players} places are taken.`);
    }
    await tx.championsEntry.create({ data: { editionId: edition.id, userId } });
  });
}

/** Leaves (by userId) or is removed by the host (by entryId). */
export async function removeEntry(where: { userId: string } | { id: string }) {
  await withOpenEdition(async (tx, edition) => {
    await tx.championsEntry.deleteMany({ where: { ...where, editionId: edition.id } });
  });
}

/** Saves the host's order; null goes back to seeding by XP. */
export async function saveSeeding(order: string[] | null) {
  await withOpenEdition(async (tx, edition) => {
    if (!order) {
      await tx.championsEntry.updateMany({ where: { editionId: edition.id }, data: { seed: null } });
      return;
    }
    const entries = await tx.championsEntry.findMany({
      where: { editionId: edition.id },
      select: { id: true },
    });
    const known = new Set(entries.map((e) => e.id));
    if (order.length !== known.size || new Set(order).size !== order.length || order.some((id) => !known.has(id))) {
      throw new ChampionsError("The player list changed while you were seeding. Try again.");
    }
    for (const [seed, id] of order.entries()) {
      await tx.championsEntry.update({ where: { id }, data: { seed } });
    }
  });
}

/** Draws everything at once and in secret; the stage then reveals it step by step. */
export async function startDraw() {
  await withOpenEdition(async (tx, edition) => {
    const rows = await tx.championsEntry.findMany({
      where: { editionId: edition.id },
      include: ENTRY_INCLUDE,
    });
    if (rows.length !== edition.players) {
      throw new ChampionsError(`The draw needs ${edition.players} players; ${rows.length} registered.`);
    }
    const seeded = seedEntries(
      rows.map((r) => ({ id: r.id, group: r.user.squad?.name ?? null, seed: r.seed, xp: r.user.totalXp, name: r.user.name }))
    );
    const groups = new Map(seeded.map((e) => [e.id, e.group]));
    const order = seeded.map((e) => e.id);
    const { potSize } = championsFormat(edition);
    const fixtures = drawLeague(edition, order, secureRandom, (id) => groups.get(id) ?? null);
    const pots = cutPots(order, potSize);
    // Pot 1 empties first, in a random order inside each pot.
    const balls = pots.flatMap((pot) => shuffle(pot, secureRandom));

    for (const [seed, { id }] of seeded.entries()) {
      await tx.championsEntry.update({
        where: { id },
        data: { seed, pot: pots.findIndex((pot) => pot.includes(id)) + 1, drawOrder: balls.indexOf(id) },
      });
    }
    await tx.championsMatch.createMany({
      data: fixtures.map((f) => ({
        editionId: edition.id,
        matchday: f.matchday,
        homeId: f.home,
        awayId: f.away,
      })),
    });
    await tx.championsEdition.update({
      where: { id: edition.id },
      data: { status: "DRAWING", drawStep: 0 },
    });
  });
}

async function drawingEdition() {
  const edition = await currentEdition();
  if (edition?.status !== "DRAWING") throw new ChampionsError("No draw is running.");
  return { ...edition, last: drawSteps(edition.players) };
}

/**
 * Opens the next ball or brings out the opponents. `from` is the step the host was
 * looking at, so a double press or a second host never skips a player.
 */
export async function advanceDraw(from: number) {
  const { id, last } = await drawingEdition();
  const step = from + 1;
  await prisma.championsEdition.updateMany({
    where: { id, status: "DRAWING", drawStep: from },
    data: { drawStep: step, ...(step >= last ? { status: "DRAWN" as const } : {}) },
  });
}

export async function finishDraw() {
  const { id, last } = await drawingEdition();
  await prisma.championsEdition.updateMany({
    where: { id, status: "DRAWING" },
    data: { drawStep: last, status: "DRAWN" },
  });
}

/** The end of the Cairo day `days` from now. */
export function deadlineIn(days: number): Date {
  return labDayRangeUtc(cairoDateString(new Date(Date.now() + days * 86_400_000))).end;
}

export async function publishCalendar() {
  const edition = await currentEdition();
  if (edition?.status !== "DRAWN") throw new ChampionsError("The draw has not finished yet.");
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.championsEdition.updateMany({
      where: { id: edition.id, calendarAt: null },
      data: { calendarAt: new Date() },
    });
    if (!count) return;
    const { _max } = await tx.championsMatch.aggregate({
      where: { editionId: edition.id, round: "LEAGUE" },
      _max: { matchday: true },
    });
    for (let day = 1; day <= (_max.matchday ?? 0); day++) {
      await tx.championsMatch.updateMany({
        where: { editionId: edition.id, round: "LEAGUE", matchday: day },
        data: { playBy: deadlineIn(day * edition.roundDays) },
      });
    }
  });
}

/** Changes the problems of matches that have not started yet. */
export async function setMatchLevel(ratingMin: number, ratingMax: number) {
  const edition = await currentEdition();
  if (!edition) throw new ChampionsError("No Champions League is open right now.", 404);
  await prisma.championsEdition.update({ where: { id: edition.id }, data: { ratingMin, ratingMax } });
}

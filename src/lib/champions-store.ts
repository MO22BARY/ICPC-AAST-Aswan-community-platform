// src/lib/champions-store.ts
// Server-side reads and writes behind /api/champions.
import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  championsFormat,
  cutPots,
  drawFixtures,
  drawSteps,
  seedEntries,
  shuffle,
  stageAt,
} from "@/lib/champions-league";

/** A refusal the visitor should read, with its HTTP status. */
export class ChampionsError extends Error {
  constructor(
    message: string,
    readonly status = 409
  ) {
    super(message);
  }
}

const secureRandom = () => randomInt(2 ** 47) / 2 ** 47;

const ENTRY_INCLUDE = {
  user: { select: { id: true, username: true, name: true, cfHandle: true, totalXp: true, squad: { select: { name: true } } } },
} as const;

async function currentEdition(db: Prisma.TransactionClient = prisma) {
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
  work: (tx: Prisma.TransactionClient, edition: { id: string; players: number }) => Promise<T>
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
        matches: { select: { id: true, matchday: true, homeId: true, awayId: true }, orderBy: { homeId: "asc" } },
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
      drawOrder: live && e.drawOrder !== null && e.drawOrder >= live.ballsOpen ? null : e.drawOrder,
    }))
  );

  return {
    verified: Boolean(me?.isVerified && me.cfHandle),
    myEntryId: entries.find((e) => e.userId === userId)?.id ?? null,
    edition: edition && {
      id: edition.id,
      title: edition.title,
      players: edition.players,
      status: edition.status,
      drawStep: edition.drawStep,
      calendarPublished: edition.calendarAt !== null,
      entries,
      matches: edition.matches
        .filter((m) => shown.has(m.homeId) || shown.has(m.awayId))
        .map((m) => ({ ...m, matchday: edition.calendarAt ? m.matchday : null })),
    },
  };
}

export type ChampionsState = Awaited<ReturnType<typeof readChampions>>;
export type ChampionsEditionView = NonNullable<ChampionsState["edition"]>;
export type ChampionsEntryView = ChampionsEditionView["entries"][number];

export async function openEdition(hostId: string, title: string, players: number) {
  await prisma.$transaction(async (tx) => {
    // One edition at a time, even when two hosts press the button together.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('champions-edition'))`;
    if (await currentEdition(tx)) {
      throw new ChampionsError("An edition is already open. Cancel it before opening another.");
    }
    await tx.championsEdition.create({ data: { title, players, createdById: hostId } });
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
    const pots = cutPots(seeded.map((e) => e.id), championsFormat(edition.players).potSize);
    const fixtures = drawFixtures(pots, secureRandom, (id) => groups.get(id) ?? null);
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

export async function publishCalendar() {
  const edition = await currentEdition();
  if (edition?.status !== "DRAWN") throw new ChampionsError("The draw has not finished yet.");
  if (edition.calendarAt) return;
  await prisma.championsEdition.update({ where: { id: edition.id }, data: { calendarAt: new Date() } });
}

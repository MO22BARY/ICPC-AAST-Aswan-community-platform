// src/lib/champions-match-store.ts
// Plays the matches: starting them, reading the result from Codeforces, and moving
// winners through the bracket.
import type { ChampionsEdition, ChampionsMatch, Prisma } from "@prisma/client";
import {
  afterPeriod,
  drawBracket,
  judgePeriod,
  knockoutRounds,
  leagueTable,
  periodRules,
  READY_MS,
  roundAfter,
  walkoverGoals,
} from "@/lib/champions-match";
import { ChampionsError, currentEdition, deadlineIn, secureRandom } from "@/lib/champions-store";
import { fetchRecentUserStatus, fetchUserStatus, type CFSubmission } from "@/lib/codeforces";
import { cfProblemKey, fetchCfProblemset, pickDuelProblems } from "@/lib/duels";
import { prisma } from "@/lib/prisma";

type Tx = Prisma.TransactionClient;

const PLAYER = { select: { id: true, name: true, cfHandle: true, isVerified: true } } as const;
const SIDE = { include: { user: PLAYER, members: { include: { user: PLAYER } } } } as const;
const SIDES = { home: SIDE, away: SIDE } as const;

type Side = Prisma.ChampionsEntryGetPayload<typeof SIDE>;

/** Everybody whose solves count for this side. */
const squadOf = (side: Side) => (side.members.length ? side.members.map((m) => m.user) : [side.user]);

/** One result at a time per edition, so the bracket never moves twice for one match. */
async function withMatch<T>(
  matchId: string,
  work: (tx: Tx, match: Prisma.ChampionsMatchGetPayload<{ include: typeof SIDES & { edition: true } }>) => Promise<T>
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      const edition = await currentEdition(tx);
      if (!edition?.calendarAt) throw new ChampionsError("No Champions League match can be played right now.");
      await tx.$queryRaw`SELECT id FROM "ChampionsEdition" WHERE id = ${edition.id} FOR UPDATE`;
      const match = await tx.championsMatch.findFirst({
        where: { id: matchId, editionId: edition.id },
        include: { ...SIDES, edition: true },
      });
      if (!match) throw new ChampionsError("That match does not exist.", 404);
      return work(tx, match);
    },
    { timeout: 15_000 }
  );
}

/** Marks a player as here (or not). The second one to press starts the clock. */
export async function setReady(userId: string, matchId: string, ready: boolean, topic?: string) {
  const both = await withMatch(matchId, async (tx, match) => {
    const playsFor = (entry: Side) => squadOf(entry).some((p) => p.id === userId);
    const side = playsFor(match.home) ? "home" : playsFor(match.away) ? "away" : null;
    if (!side) throw new ChampionsError("Only the two sides can start this match.", 403);
    if (match.status === "LIVE") return false;
    if (match.status === "FINISHED") throw new ChampionsError("This match is already finished.");
    const mine = side === "home" ? "homeReadyAt" : "awayReadyAt";
    if (!ready) {
      await tx.championsMatch.update({ where: { id: matchId }, data: { [mine]: null } });
      return false;
    }
    const unlinked = [match.home, match.away].flatMap(squadOf).find((p) => !p.isVerified || !p.cfHandle);
    if (unlinked) throw new ChampionsError(`${unlinked.name} needs a verified Codeforces handle.`);
    const picked = side === "home" ? (topic ?? match.topic) : match.topic;
    if (side === "home" && !picked) throw new ChampionsError("Pick the topic first.", 400);
    await tx.championsMatch.update({
      where: { id: matchId },
      data: { [mine]: new Date(), topic: picked },
    });
    const other = side === "home" ? match.awayReadyAt : match.homeReadyAt;
    return other !== null && Date.now() - other.getTime() < READY_MS;
  });
  if (!both) return;
  try {
    await kickOff(matchId);
  } catch (err) {
    // Nobody waits for a start that failed: both see the button again.
    await prisma.championsMatch.updateMany({
      where: { id: matchId, status: "SCHEDULED" },
      data: { homeReadyAt: null, awayReadyAt: null },
    });
    if (err instanceof ChampionsError) throw err;
    console.error("[champions] kick-off failed:", err);
    throw new ChampionsError("Codeforces is not answering. Try again in a minute.", 502);
  }
}

async function kickOff(matchId: string) {
  const match = await prisma.championsMatch.findUniqueOrThrow({
    where: { id: matchId },
    include: { ...SIDES, edition: true },
  });
  const { period, edition } = match;
  const rules = periodRules(period, edition);

  const seen = new Set<string>();
  const pool = await fetchCfProblemset();
  // One after the other: Codeforces refuses parallel callers.
  for (const user of [match.home, match.away].flatMap(squadOf)) {
    for (const sub of await fetchUserStatus(user.cfHandle as string)) {
      const contestId = sub.problem.contestId ?? sub.contestId;
      if (contestId) seen.add(cfProblemKey(contestId, sub.problem.index));
    }
  }
  const used = await prisma.championsProblem.findMany({
    where: { match: { editionId: edition.id } },
    select: { problemId: true },
  });
  for (const { problemId } of used) seen.add(problemId);

  const pick = (tags: string[]) =>
    pickDuelProblems(pool, seen, {
      mode: "LOCKOUT",
      problemCount: rules.problems,
      ratingMin: edition.ratingMin,
      // A penalty is an easy one, whatever the topic.
      ratingMax: period === "PENALTIES" ? edition.ratingMin : edition.ratingMax,
      tags,
      rng: secureRandom,
    });
  let picked = pick(period === "PENALTIES" || !match.topic ? [] : [match.topic]);
  // The topic is fixed once the match has begun, so a used-up one must not block extra time.
  if (!picked.length && period === "EXTRA") picked = pick([]);
  if (!picked.length) {
    throw new ChampionsError(
      `Not enough new "${match.topic}" problems rated ${edition.ratingMin}–${edition.ratingMax}. The home side has to pick another topic.`
    );
  }

  await withMatch(matchId, async (tx, now) => {
    if (now.status !== "SCHEDULED" || now.period !== period || !now.homeReadyAt || !now.awayReadyAt) return;
    const players = [now.homeId, now.awayId];
    const busy = await tx.championsMatch.count({
      where: { status: "LIVE", OR: [{ homeId: { in: players } }, { awayId: { in: players } }] },
    });
    if (busy) throw new ChampionsError("One of you is still playing another match.");
    const startedAt = new Date();
    const taken = await tx.championsProblem.count({ where: { matchId } });
    await tx.championsProblem.createMany({
      data: picked.map((p, i) => ({
        matchId,
        period,
        order: taken + i,
        problemId: p.problemId,
        name: p.name,
        rating: p.rating,
        url: p.problemUrl,
      })),
    });
    await tx.championsMatch.update({
      where: { id: matchId },
      data: {
        status: "LIVE",
        startedAt,
        endsAt: new Date(startedAt.getTime() + rules.minutes * 60_000),
        homeReadyAt: null,
        awayReadyAt: null,
        syncedAt: null,
        checkedAt: null,
      },
    });
  });
}

const SYNC_SPACING_MS = 4_000;
const RECENT = 100;

/** Everything a handle sent since `since`, however long ago the match was. */
export async function submissionsSince(handle: string | null, since: Date): Promise<CFSubmission[]> {
  if (!handle) return [];
  const recent = await fetchRecentUserStatus(handle, RECENT);
  const oldest = recent[recent.length - 1];
  const reachesBack = recent.length < RECENT || oldest.creationTimeSeconds * 1000 < since.getTime();
  return reachesBack ? recent : fetchUserStatus(handle);
}

/**
 * Asks Codeforces about the live match that has waited longest. Every viewer calls this,
 * but the edition's own clock lets only one through every few seconds.
 */
export async function syncLiveMatch() {
  const edition = await currentEdition();
  if (!edition) return;
  const match = await prisma.championsMatch.findFirst({
    where: { editionId: edition.id, status: "LIVE" },
    orderBy: { syncedAt: { sort: "asc", nulls: "first" } },
    include: { ...SIDES, problems: true },
  });
  if (!match?.startedAt || !match.endsAt) return;

  const now = new Date();
  // Two whole teams take longer to read, and the next reader must not start on top of this one.
  const spacing = Math.max(SYNC_SPACING_MS, edition.teamSize * 2 * 1_000);
  const turn = await prisma.championsEdition.updateMany({
    where: {
      id: edition.id,
      OR: [{ syncedAt: null }, { syncedAt: { lt: new Date(now.getTime() - spacing) } }],
    },
    data: { syncedAt: now },
  });
  if (!turn.count) return;
  await prisma.championsMatch.update({ where: { id: match.id }, data: { syncedAt: now } });

  const { startedAt, endsAt } = match;
  const homeSubs: CFSubmission[] = [];
  const awaySubs: CFSubmission[] = [];
  try {
    for (const p of squadOf(match.home)) homeSubs.push(...(await submissionsSince(p.cfHandle, startedAt)));
    for (const p of squadOf(match.away)) awaySubs.push(...(await submissionsSince(p.cfHandle, startedAt)));
  } catch (err) {
    // The page shows how old the last answer is; the next turn asks again.
    console.warn("[champions] Codeforces did not answer:", err);
    return;
  }

  const current = match.problems.filter((p) => !isEarlierPeriod(p, match));
  const verdict = judgePeriod({ problems: current, startedAt, endsAt, homeSubs, awaySubs, now });

  await withMatch(match.id, async (tx, fresh) => {
    // The host may have settled it while Codeforces was answering.
    if (fresh.status !== "LIVE" || fresh.startedAt?.getTime() !== startedAt.getTime()) return;
    // A slower request must not overwrite what a later one already read.
    if (fresh.checkedAt && fresh.checkedAt > now) return;

    const entryOf = { home: match.homeId, away: match.awayId };
    for (const goal of verdict.goals) {
      await tx.championsProblem.update({
        where: { id: goal.id },
        data: { scorerId: goal.scorer && entryOf[goal.scorer], scoredAt: goal.at },
      });
    }
    const problems = await tx.championsProblem.findMany({ where: { matchId: match.id } });
    const count = (scorerId: string, penalties: boolean) =>
      problems.filter((p) => p.scorerId === scorerId && (p.period === "PENALTIES") === penalties).length;
    const score = {
      homeGoals: count(match.homeId, false),
      awayGoals: count(match.awayId, false),
      homePens: count(match.homeId, true),
      awayPens: count(match.awayId, true),
    };
    await tx.championsMatch.update({
      where: { id: match.id },
      data: {
        ...score,
        checkedAt: now,
        ...(match.period === "NORMAL" ? { homeCards: verdict.homeCards, awayCards: verdict.awayCards } : {}),
      },
    });
    if (!verdict.over) return;

    const outcome = afterPeriod({
      round: match.round,
      period: match.period,
      ...score,
      penaltiesTaken: problems.filter((p) => p.period === "PENALTIES").length,
    });
    if (outcome.done) {
      await finish(tx, fresh, {
        winnerId: outcome.winner && entryOf[outcome.winner],
        decidedBy: outcome.decidedBy,
      });
    } else {
      // Both players press ready again, so nobody loses extra time by being away.
      await tx.championsMatch.update({
        where: { id: match.id },
        data: { status: "SCHEDULED", period: outcome.next, startedAt: null, endsAt: null },
      });
    }
  });
}

/** Problems of a period already settled; a penalty shoot-out plays its latest one only. */
function isEarlierPeriod(
  problem: { period: string; order: number },
  match: { period: string; problems: { order: number }[] }
) {
  if (problem.period !== match.period) return true;
  return match.period === "PENALTIES" && match.problems.some((p) => p.order > problem.order);
}

async function finish(
  tx: Tx,
  match: ChampionsMatch & { edition: ChampionsEdition },
  result: Prisma.ChampionsMatchUpdateInput & { winnerId: string | null }
) {
  await tx.championsMatch.update({
    where: { id: match.id },
    data: { ...result, status: "FINISHED", finishedAt: new Date(), homeReadyAt: null, awayReadyAt: null },
  });
  const { editionId, round, slot } = match;
  if (round === "LEAGUE" || slot === null || !result.winnerId) return;
  const next = roundAfter(round, match.edition);
  if (!next) return;

  // A play-off winner meets the direct qualifier waiting in the same slot; later on,
  // the winners of two neighbouring slots meet.
  let rivalId: string | null | undefined;
  if (round === "PLAYOFF") {
    rivalId = (await tx.championsEntry.findFirst({ where: { editionId, slot } }))?.id;
  } else {
    const neighbour = await tx.championsMatch.findFirst({
      where: { editionId, round, slot: slot ^ 1, status: "FINISHED" },
    });
    rivalId = neighbour?.winnerId;
  }
  if (!rivalId) return;
  const [home, away] = await tx.championsEntry.findMany({
    where: { id: { in: [result.winnerId, rivalId] } },
    orderBy: { rank: "asc" },
  });
  await tx.championsMatch.create({
    data: {
      editionId,
      round: next,
      matchday: 0,
      slot: round === "PLAYOFF" ? slot : slot >> 1,
      homeId: home.id,
      awayId: away.id,
      playBy: deadlineIn(match.edition.roundDays),
    },
  });
}

/** The host settles a match by hand: a 3–0 for whoever turned up, or a loss for both. */
export async function awardMatch(matchId: string, winnerId: string | null) {
  await withMatch(matchId, async (tx, match) => {
    if (match.status === "FINISHED") throw new ChampionsError("This match is already finished.");
    if (winnerId && winnerId !== match.homeId && winnerId !== match.awayId) {
      throw new ChampionsError("That side is not in this match.", 400);
    }
    if (!winnerId && match.round !== "LEAGUE") {
      throw new ChampionsError("A knockout match needs a winner.");
    }
    await finish(tx, match, {
      winnerId,
      decidedBy: winnerId ? "WALKOVER" : "VOID",
      homeGoals: winnerId === match.homeId ? walkoverGoals(match.edition.matchProblems) : 0,
      awayGoals: winnerId === match.awayId ? walkoverGoals(match.edition.matchProblems) : 0,
      homePens: 0,
      awayPens: 0,
    });
  });
}

/** Wipes a result so the match can be played again, unless something was built on it. */
export async function replayMatch(matchId: string) {
  await withMatch(matchId, async (tx, match) => {
    const { editionId, round, slot } = match;
    if (match.status === "SCHEDULED" && match.period === "NORMAL") return;
    const next = roundAfter(round, match.edition);
    const builtOn =
      round === "LEAGUE"
        ? await tx.championsMatch.count({ where: { editionId, round: { not: "LEAGUE" } } })
        : next && slot !== null
          ? await tx.championsMatch.count({
              where: { editionId, round: next, slot: round === "PLAYOFF" ? slot : slot >> 1 },
            })
          : 0;
    if (builtOn) throw new ChampionsError("The next round already depends on this result.");
    await tx.championsProblem.deleteMany({ where: { matchId } });
    await tx.championsMatch.update({
      where: { id: matchId },
      data: {
        status: "SCHEDULED",
        period: "NORMAL",
        homeReadyAt: null,
        awayReadyAt: null,
        startedAt: null,
        endsAt: null,
        finishedAt: null,
        homeGoals: 0,
        awayGoals: 0,
        homePens: 0,
        awayPens: 0,
        homeCards: 0,
        awayCards: 0,
        winnerId: null,
        decidedBy: null,
      },
    });
  });
}

/** Freezes the table and draws the bracket. */
export async function startKnockouts() {
  await prisma.$transaction(
    async (tx) => {
      const edition = await currentEdition(tx);
      if (!edition?.calendarAt) throw new ChampionsError("The league phase has not started.");
      await tx.$queryRaw`SELECT id FROM "ChampionsEdition" WHERE id = ${edition.id} FOR UPDATE`;
      const [entries, matches] = await Promise.all([
        tx.championsEntry.findMany({ where: { editionId: edition.id }, select: { id: true, seed: true } }),
        tx.championsMatch.findMany({ where: { editionId: edition.id } }),
      ]);
      if (matches.some((m) => m.round !== "LEAGUE")) return;
      const left = matches.filter((m) => m.status !== "FINISHED").length;
      if (left) throw new ChampionsError(`${left} league matches are still to be played.`);

      const table = leagueTable(entries, matches);
      for (const { id, rank } of table) await tx.championsEntry.update({ where: { id }, data: { rank } });
      const at = (rank: number) => table[rank - 1].id;
      const ties = drawBracket(edition, secureRandom);
      for (const { slot, direct } of ties) {
        if (direct) await tx.championsEntry.update({ where: { id: at(direct) }, data: { slot } });
      }
      await tx.championsMatch.createMany({
        data: ties.map(({ slot, home, away }) => ({
          editionId: edition.id,
          round: knockoutRounds(edition)[0],
          matchday: 0,
          slot,
          homeId: at(home),
          awayId: at(away),
          playBy: deadlineIn(edition.roundDays),
        })),
      });
    },
    { timeout: 15_000 }
  );
}

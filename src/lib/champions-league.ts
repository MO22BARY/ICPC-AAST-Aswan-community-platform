// src/lib/champions-league.ts
// Champions League format and draw — the UEFA league-phase system scaled to our
// community. Pure functions only, shared by the API, the page and the test suite.

export type ChampionsSize = 12 | 18 | 24 | 36;

export interface ChampionsFormat {
  players: ChampionsSize;
  pots: number;
  potSize: number;
  /** Two opponents from every pot, one at home and one away. */
  matchesPerPlayer: number;
  totalMatches: number;
  /** Ranks 1..directTo skip the play-offs. */
  directTo: number;
  directRound: string;
  /** Ranks directTo+1..playoffTo meet in the knockout play-offs; the rest are out. */
  playoffTo: number;
}

function format(
  players: ChampionsSize,
  pots: number,
  directTo: number,
  directRound: string
): ChampionsFormat {
  return {
    players,
    pots,
    potSize: players / pots,
    matchesPerPlayer: pots * 2,
    totalMatches: players * pots,
    directTo,
    directRound,
    playoffTo: directTo * 3,
  };
}

export const CHAMPIONS_FORMATS: Record<ChampionsSize, ChampionsFormat> = {
  12: format(12, 2, 2, "Semi-finals"),
  // Two pots, not three: four matches each keeps a season short enough to finish.
  18: format(18, 2, 4, "Quarter-finals"),
  24: format(24, 4, 4, "Quarter-finals"),
  // The real thing: four pots of nine.
  36: format(36, 4, 8, "Round of 16"),
};

export const CHAMPIONS_SIZES: ChampionsSize[] = [12, 18, 24, 36];
export const DEFAULT_CHAMPIONS_SIZE: ChampionsSize = 18;

export function championsFormat(players: number): ChampionsFormat {
  return CHAMPIONS_FORMATS[players as ChampionsSize] ?? CHAMPIONS_FORMATS[DEFAULT_CHAMPIONS_SIZE];
}

export const MATCH_RULES = { problems: 3, minutes: 45, extraTimeMinutes: 15 } as const;

/** Seeding: the host's manual order first, then everybody else by XP. */
export function seedEntries<T extends { seed: number | null; xp: number; name: string }>(
  entries: T[]
): T[] {
  return [...entries].sort(
    (a, b) =>
      (a.seed ?? Infinity) - (b.seed ?? Infinity) ||
      b.xp - a.xp ||
      a.name.localeCompare(b.name)
  );
}

/** Cuts a seeded list into pots, strongest first. */
export function cutPots<T>(seeded: T[], potSize: number): T[][] {
  const pots: T[][] = [];
  for (let i = 0; i < seeded.length; i += potSize) pots.push(seeded.slice(i, i + potSize));
  return pots;
}

export interface Fixture {
  matchday: number;
  home: string;
  away: string;
}

export function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type Pairing = [home: string, away: string];

/** UEFA keeps clubs of one association apart; here the association is the group. */
export type GroupOf = (player: string) => string | null;

const clashes = (pairings: Pairing[], groupOf: GroupOf) =>
  pairings.filter(([a, b]) => groupOf(a) !== null && groupOf(a) === groupOf(b)).length;

/** Random tries, keeping the one that puts the fewest groupmates against each other. */
function bestOf(make: () => Pairing[], groupOf: GroupOf): Pairing[] {
  let best = make();
  let cost = clashes(best, groupOf);
  for (let i = 0; i < 400 && cost > 0; i++) {
    const next = make();
    const nextCost = clashes(next, groupOf);
    if (nextCost < cost) [best, cost] = [next, nextCost];
  }
  return best;
}

/** Two pots meet twice: A hosts, then B hosts, and nobody meets the same player again. */
function betweenPots(a: string[], b: string[], rng: () => number): Pairing[] {
  const guests = shuffle(b, rng);
  const hosts = shuffle(a, rng);
  // Rotating the pairing by 1..n-1 places guarantees a different opponent every time.
  const turn = 1 + Math.floor(rng() * (a.length - 1));
  return hosts.flatMap((p, i): Pairing[] => [
    [p, guests[i]],
    [guests[(i + turn) % guests.length], p],
  ]);
}

/** Inside one pot: a random ring where everyone hosts the next player along. */
function insidePot(pot: string[], rng: () => number): Pairing[] {
  const ring = shuffle(pot, rng);
  return ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
}

/**
 * Takes one home game per player out of `left`, so that every player also has exactly
 * one away game in it (a random perfect matching of hosts to guests).
 */
function takeRound(left: Pairing[], rng: () => number): Pairing[] {
  const guestsOf = new Map<string, string[]>();
  for (const [home, away] of shuffle(left, rng)) {
    guestsOf.set(home, [...(guestsOf.get(home) ?? []), away]);
  }
  const hostOf = new Map<string, string>();
  const place = (home: string, tried: Set<string>): boolean => {
    for (const away of guestsOf.get(home) ?? []) {
      if (tried.has(away)) continue;
      tried.add(away);
      const holder = hostOf.get(away);
      if (holder === undefined || place(holder, tried)) {
        hostOf.set(away, home);
        return true;
      }
    }
    return false;
  };
  for (const home of shuffle([...guestsOf.keys()], rng)) place(home, new Set());
  return [...hostOf].map(([away, home]) => [home, away]);
}

/**
 * Splits a round into two matchdays, one home and one away for each player. A round is
 * a set of rings (host, guest, his guest, ...); only rings of even length can alternate.
 */
function splitRound(round: Pairing[]): [Pairing[], Pairing[]] | null {
  const guestOf = new Map(round);
  const days: [Pairing[], Pairing[]] = [[], []];
  while (guestOf.size) {
    const start = guestOf.keys().next().value as string;
    let home = start;
    let length = 0;
    do {
      const away = guestOf.get(home) as string;
      guestOf.delete(home);
      days[length % 2].push([home, away]);
      home = away;
      length++;
    } while (home !== start);
    if (length % 2) return null;
  }
  return days;
}

/** Who meets whom, and where: one home and one away opponent from every pot. */
function drawOpponents(pots: string[][], rng: () => number, groupOf: GroupOf): Pairing[] {
  return pots.flatMap((pot, a) => [
    ...bestOf(() => insidePot(pot, rng), groupOf),
    ...pots.slice(a + 1).flatMap((other) => bestOf(() => betweenPots(pot, other, rng), groupOf)),
  ]);
}

/** One random try at the calendar; null when a round does not alternate. */
function splitIntoMatchdays(pairings: Pairing[], rng: () => number): Pairing[][] | null {
  let left = pairings;
  const days: Pairing[][] = [];
  while (left.length) {
    const round = takeRound(left, rng);
    const split = splitRound(round);
    if (!split) return null;
    days.push(...split);
    const used = new Set(round.map((p) => p.join()));
    left = left.filter((p) => !used.has(p.join()));
  }
  return days;
}

/**
 * The league-phase draw. Everybody gets two opponents from every pot (one home, one
 * away) and plays once per matchday. Matchdays come in pairs that hold one home and
 * one away game for each player, so nobody has more than two of either in a row and
 * everyone opens and closes with one of each — UEFA's own scheduling rules.
 */
export function drawFixtures(
  pots: string[][],
  rng: () => number,
  groupOf: GroupOf = () => null
): Fixture[] {
  if (pots.some((pot) => pot.length < 3 || pot.length !== pots[0].length)) {
    throw new Error("Every pot needs the same number of players, three or more.");
  }
  // Some sets of opponents cannot be split into balanced matchdays, mostly with two pots
  // where there are few ways to do it. Those are thrown away and drawn again, unseen.
  for (let draw = 0; draw < 2_000; draw++) {
    const pairings = drawOpponents(pots, rng, groupOf);
    for (let attempt = 0; attempt < 50; attempt++) {
      const days = splitIntoMatchdays(pairings, rng);
      if (!days) continue;
      return days.flatMap((day, i) =>
        shuffle(day, rng).map(([home, away]) => ({ matchday: i + 1, home, away }))
      );
    }
  }
  throw new Error("No calendar was found for this draw.");
}

// ---- The show: a ball is opened by hand, then a button brings the opponents ----

export function drawSteps(players: number): number {
  return players * 2;
}

/** Reads a step: who is on stage, whether his opponents are out, how many are done. */
export function stageAt(step: number) {
  return {
    ballsOpen: Math.ceil(step / 2),
    opponentsOut: Math.floor(step / 2),
    /** True when the next press is the opponents button, not a new ball. */
    awaitingOpponents: step % 2 === 1,
  };
}

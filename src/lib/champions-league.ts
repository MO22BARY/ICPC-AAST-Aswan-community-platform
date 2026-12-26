// src/lib/champions-league.ts
// Root Cup format and draw: a league with one shared table, then a knockout tree, sized to our
// community. Pure functions only, shared by the API, the page and the test suite.

export const CUP_NAME = "Root Cup";

/** What the host chooses. Everything else about the league follows from it. */
export interface LeagueSettings {
  players: number;
  /** League matches per player. */
  matchesEach: number;
  /** Players left when the knockouts proper begin: 2 is a final, 4 the semi-finals, ... */
  bracket: number;
  /** UEFA's extra round: half the bracket goes straight in, the next players fight for the rest. */
  playoffs: boolean;
}

export interface ChampionsFormat extends LeagueSettings {
  /** How the opponents are found. */
  kind: "pots" | "ring" | "all" | "all-twice";
  pots: number;
  potSize: number;
  opponents: number;
  totalMatches: number;
  /** Ranks 1..directTo skip the play-offs. */
  directTo: number;
  directRound: string;
  /** Ranks directTo+1..playoffTo meet in the knockout play-offs; the rest are out. */
  playoffTo: number;
}

/** Members of a side; 1 is a league of single players. */
export const TEAM_SIZE_OPTIONS = [1, 2, 3, 4, 5, 6] as const;

/** What the league calls a side. */
export const sideNoun = (teamSize: number) => (teamSize > 1 ? "team" : "player");

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 36;
/** A knockout round by the players left in it. Depth counts the steps still to go to the root. */
export const BRACKET_ROUND: Record<number, string> = {
  2: "The Root (final)",
  4: "Depth 1 (semi-finals)",
  8: "Depth 2 (quarter-finals)",
  16: "Depth 3 (last 16)",
};

/** Two opponents from every pot is the real system; it needs even pots of three or more. */
const potsFit = (players: number, matchesEach: number) =>
  players % 2 === 0 &&
  matchesEach % 2 === 0 &&
  players % (matchesEach / 2) === 0 &&
  players / (matchesEach / 2) >= 3 &&
  // Two pots of three always leave rings of odd length, which no calendar can hold.
  !(players === 6 && matchesEach === 4);

/** The league lengths a field of this size can really play. */
export function matchOptions(players: number): number[] {
  const some = [2, 4, 6, 8].filter(
    (n) => n < players - 1 && (players % 2 === 1 || potsFit(players, n))
  );
  const everyone = players <= 10 ? [players - 1] : [];
  const twice = players <= 6 ? [(players - 1) * 2] : [];
  return [...some, ...everyone, ...twice];
}

/** The ways out of the league that leave the table something to decide. */
export function bracketOptions(players: number): Pick<LeagueSettings, "bracket" | "playoffs">[] {
  return [2, 4, 8, 16].flatMap((bracket) => [
    ...(bracket <= players ? [{ bracket, playoffs: false }] : []),
    ...(bracket >= 4 && bracket * 1.5 < players ? [{ bracket, playoffs: true }] : []),
  ]);
}

/** A sensible league for this many players, for the host to change from there. */
export function defaultSettings(players: number): LeagueSettings {
  const lengths = matchOptions(players);
  const wanted = players >= 24 ? [8, 4] : players === 4 ? [3] : [4, players - 1];
  const matchesEach = wanted.find((n) => lengths.includes(n)) ?? lengths[lengths.length - 1];
  // Two thirds of the field stay in, as at UEFA; a small field goes straight to the last rounds.
  const uefa = bracketOptions(players).filter((o) => o.playoffs && o.bracket * 4.5 <= players * 2);
  const small = { bracket: players < 5 ? 2 : 4, playoffs: false };
  return { players, matchesEach, ...(players >= 12 ? (uefa[uefa.length - 1] ?? small) : small) };
}

export function validSettings(s: LeagueSettings): boolean {
  return (
    Number.isInteger(s.players) &&
    s.players >= MIN_PLAYERS &&
    s.players <= MAX_PLAYERS &&
    matchOptions(s.players).includes(s.matchesEach) &&
    bracketOptions(s.players).some((o) => o.bracket === s.bracket && o.playoffs === s.playoffs)
  );
}

export function championsFormat({ players, matchesEach, bracket, playoffs }: LeagueSettings): ChampionsFormat {
  const kind =
    matchesEach === (players - 1) * 2
      ? "all-twice"
      : matchesEach === players - 1
        ? "all"
        : potsFit(players, matchesEach)
          ? "pots"
          : "ring";
  const pots = kind === "pots" ? matchesEach / 2 : 1;
  const directTo = playoffs ? bracket / 2 : bracket;
  return {
    players,
    matchesEach,
    bracket,
    playoffs,
    kind,
    pots,
    potSize: players / pots,
    opponents: kind === "all-twice" ? players - 1 : matchesEach,
    totalMatches: (players * matchesEach) / 2,
    directTo,
    directRound: BRACKET_ROUND[bracket],
    playoffTo: playoffs ? directTo * 3 : directTo,
  };
}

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
 * The real league-phase draw. Everybody gets two opponents from every pot (one home, one
 * away) and plays once per matchday. Matchdays come in pairs that hold one home and
 * one away game for each player, so nobody has more than two of either in a row and
 * everyone opens and closes with one of each — UEFA's own scheduling rules.
 */
function drawFromPots(pots: string[][], rng: () => number, groupOf: GroupOf): Fixture[] {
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

/**
 * Everybody meets everybody. The first m players (m odd) sit round a table and host the
 * (m - 1) / 2 players after them; with an even field the last player joins from outside and
 * takes whoever is free that day. Home games never differ by more than one.
 */
function drawEveryone(players: string[], twice: boolean, rng: () => number): Fixture[] {
  const order = shuffle(players, rng);
  const m = order.length % 2 ? order.length : order.length - 1;
  const outsider = order[m];
  const first = Array.from({ length: m }, (_, day): Pairing[] => {
    // Stepping by half the table makes home and away take turns.
    const sum = (day * ((m + 1) / 2)) % m;
    const pairs: Pairing[] = [];
    for (let i = 0; i < m; i++) {
      const j = (((sum - i) % m) + m) % m;
      const ahead = (j - i + m) % m;
      if (ahead === 0 && outsider) pairs.push(day % 2 ? [order[i], outsider] : [outsider, order[i]]);
      else if (ahead > 0 && ahead <= (m - 1) / 2) pairs.push([order[i], order[j]]);
    }
    return pairs;
  });
  const days = twice ? [...first, ...first.map((day) => day.map(([h, a]): Pairing => [a, h]))] : first;
  return numbered(days, rng);
}

const numbered = (days: Pairing[][], rng: () => number): Fixture[] =>
  days.flatMap((day, i) => shuffle(day, rng).map(([home, away]) => ({ matchday: i + 1, home, away })));

/** Fills matchdays one by one, whoever has most left to play first. */
function packMatchdays(pairings: Pairing[], rng: () => number): Pairing[][] {
  let left = pairings;
  const days: Pairing[][] = [];
  while (left.length) {
    const toPlay = new Map<string, number>();
    for (const p of left.flat()) toPlay.set(p, (toPlay.get(p) ?? 0) + 1);
    const weight = ([a, b]: Pairing) => {
      const x = toPlay.get(a) ?? 0;
      const y = toPlay.get(b) ?? 0;
      return Math.max(x, y) * 100 + x + y;
    };
    const busy = new Set<string>();
    const day: Pairing[] = [];
    for (const pair of shuffle(left, rng).sort((a, b) => weight(b) - weight(a))) {
      if (busy.has(pair[0]) || busy.has(pair[1])) continue;
      day.push(pair);
      busy.add(pair[0]).add(pair[1]);
    }
    days.push(day);
    left = left.filter((p) => !day.includes(p));
  }
  return days;
}

/**
 * An odd field cannot be cut into UEFA's pots, so the players form a ring and each hosts
 * a few of those ahead: as many home games as away, nobody twice. Of many rings the one
 * with the most even opposition is kept. Somebody rests every matchday.
 */
function drawRing(seeded: string[], matchesEach: number, rng: () => number, groupOf: GroupOf): Fixture[] {
  const n = seeded.length;
  const seed = new Map(seeded.map((id, i) => [id, i]));
  const make = () => {
    const ring = shuffle(seeded, rng);
    const steps = shuffle(Array.from({ length: (n - 1) / 2 }, (_, i) => i + 1), rng).slice(0, matchesEach / 2);
    return ring.flatMap((p, i) => steps.map((step): Pairing => [p, ring[(i + step) % n]]));
  };
  const cost = (pairings: Pairing[]) => {
    const strength = new Map<string, number>();
    for (const [a, b] of pairings) {
      strength.set(a, (strength.get(a) ?? 0) + (seed.get(b) ?? 0));
      strength.set(b, (strength.get(b) ?? 0) + (seed.get(a) ?? 0));
    }
    const fair = (matchesEach * (n - 1)) / 2;
    const uneven = [...strength.values()].reduce((sum, s) => sum + (s - fair) ** 2, 0) / n;
    return clashes(pairings, groupOf) * n + uneven;
  };
  let pairings = make();
  for (let i = 0, best = cost(pairings); i < 400; i++) {
    const next = make();
    const nextCost = cost(next);
    if (nextCost < best) [pairings, best] = [next, nextCost];
  }
  let days = packMatchdays(pairings, rng);
  for (let i = 0; i < 60 && days.length > matchesEach + 1; i++) {
    const next = packMatchdays(pairings, rng);
    if (next.length < days.length) days = next;
  }
  return numbered(days, rng);
}

/** The whole league phase for these settings; `seeded` is strongest first. */
export function drawLeague(
  settings: LeagueSettings,
  seeded: string[],
  rng: () => number,
  groupOf: GroupOf = () => null
): Fixture[] {
  const { kind, potSize, matchesEach } = championsFormat(settings);
  if (kind === "pots") return drawFromPots(cutPots(seeded, potSize), rng, groupOf);
  if (kind === "ring") return drawRing(seeded, matchesEach, rng, groupOf);
  return drawEveryone(seeded, kind === "all-twice", rng);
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

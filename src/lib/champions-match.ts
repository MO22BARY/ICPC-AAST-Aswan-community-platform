// src/lib/champions-match.ts
// How a Root Cup match is judged, how the table is ranked and how the
// bracket is laid out. Pure functions only: Codeforces and the database stay outside.
import type {
  ChampionsDecision,
  ChampionsMatchStatus,
  ChampionsPeriod,
  ChampionsRound,
} from "@prisma/client";
import { BRACKET_ROUND, type LeagueSettings } from "@/lib/champions-league";
import type { CFProblem, CFSubmission } from "@/lib/codeforces";
import { cfProblemKey } from "@/lib/duels";

interface PeriodRules {
  problems: number;
  minutes: number;
}

const TIEBREAK_RULES: Record<Exclude<ChampionsPeriod, "NORMAL">, PeriodRules> = {
  EXTRA: { problems: 1, minutes: 15 },
  PENALTIES: { problems: 1, minutes: 10 },
};

export const PERIOD_LABEL: Record<ChampionsPeriod, string> = {
  NORMAL: "Match",
  EXTRA: "One More Problem",
  PENALTIES: "Sudden Solve",
};

/** The match itself is the host's choice; what follows a level knockout is fixed. */
export function periodRules(
  period: ChampionsPeriod,
  edition: { matchProblems: number; matchMinutes: number }
): PeriodRules {
  return period === "NORMAL"
    ? { problems: edition.matchProblems, minutes: edition.matchMinutes }
    : TIEBREAK_RULES[period];
}

/** After this many penalties without a solve, the better league place goes through. */
export const MAX_PENALTIES = 3;
/** UEFA gives 3-0, but never more than the match itself could have. */
export const walkoverGoals = (matchProblems: number) => Math.min(3, matchProblems);
export const READY_MS = 5 * 60_000;

/** Codeforces needs a moment to list a submission sent in the last second. */
const SETTLE_MS = 20_000;
/** A verdict still missing this long after the whistle no longer holds the result back. */
const VERDICT_WAIT_MS = 10 * 60_000;

const PENDING = new Set<string | undefined>([undefined, "TESTING", "SUBMITTED"]);
const NOT_A_FOUL = new Set(["OK", "COMPILATION_ERROR", "SKIPPED"]);

/** What the judge needs of a submission. */
type Sent = Pick<CFSubmission, "id" | "contestId" | "creationTimeSeconds" | "verdict"> & {
  problem: Pick<CFProblem, "contestId" | "index">;
};

export interface PeriodGoal {
  id: string;
  scorer: "home" | "away" | null;
  at: Date | null;
}

/**
 * Judges one period from scratch. Each problem is a goal for whoever solved it first;
 * nothing is locked in, so a slow verdict on an earlier submission still counts.
 * `now` must be taken before the submissions were fetched.
 */
export function judgePeriod(input: {
  problems: { id: string; problemId: string }[];
  startedAt: Date;
  endsAt: Date;
  homeSubs: Sent[];
  awaySubs: Sent[];
  now: Date;
}): { goals: PeriodGoal[]; homeCards: number; awayCards: number; over: boolean } {
  const from = Math.floor(input.startedAt.getTime() / 1000);
  const to = Math.floor(input.endsAt.getTime() / 1000);
  const played = [
    ...input.homeSubs.map((sub) => ({ sub, side: "home" as const })),
    ...input.awaySubs.map((sub) => ({ sub, side: "away" as const })),
  ]
    .filter(({ sub }) => sub.creationTimeSeconds >= from && sub.creationTimeSeconds <= to)
    // The submission id settles two solves in the same second.
    .sort((a, b) => a.sub.creationTimeSeconds - b.sub.creationTimeSeconds || a.sub.id - b.sub.id);

  const cards = { home: 0, away: 0 };
  let waiting = false;
  let lastGoal = 0;
  const goals = input.problems.map(({ id, problemId }): PeriodGoal => {
    for (const { sub, side } of played) {
      const contestId = sub.problem.contestId ?? sub.contestId;
      if (!contestId || cfProblemKey(contestId, sub.problem.index) !== problemId) continue;
      if (sub.verdict === "OK") {
        lastGoal = Math.max(lastGoal, sub.creationTimeSeconds * 1000);
        return { id, scorer: side, at: new Date(sub.creationTimeSeconds * 1000) };
      }
      if (PENDING.has(sub.verdict)) waiting = true;
      else if (!NOT_A_FOUL.has(sub.verdict as string)) cards[side]++;
    }
    return { id, scorer: null, at: null };
  });

  const now = input.now.getTime();
  const end = input.endsAt.getTime();
  const allScored = goals.length > 0 && goals.every((g) => g.scorer);
  const whistle = now >= end + SETTLE_MS || (allScored && now >= lastGoal + SETTLE_MS);
  return {
    goals,
    homeCards: cards.home,
    awayCards: cards.away,
    over: whistle && (!waiting || now >= end + VERDICT_WAIT_MS),
  };
}

export type Outcome =
  | { done: true; winner: "home" | "away" | null; decidedBy: ChampionsDecision }
  | { done: false; next: ChampionsPeriod };

/** What follows a period that has just ended. In the knockouts home is the better league place. */
export function afterPeriod(m: {
  round: ChampionsRound;
  period: ChampionsPeriod;
  homeGoals: number;
  awayGoals: number;
  homePens: number;
  awayPens: number;
  penaltiesTaken: number;
}): Outcome {
  const lead = m.period === "PENALTIES" ? m.homePens - m.awayPens : m.homeGoals - m.awayGoals;
  const winner = lead > 0 ? "home" : lead < 0 ? "away" : null;
  if (winner || m.round === "LEAGUE") {
    return { done: true, winner, decidedBy: m.period === "NORMAL" ? "PLAY" : m.period };
  }
  if (m.period === "NORMAL") return { done: false, next: "EXTRA" };
  if (m.period === "PENALTIES" && m.penaltiesTaken >= MAX_PENALTIES) {
    return { done: true, winner: "home", decidedBy: "RANK" };
  }
  return { done: false, next: "PENALTIES" };
}

// ---- The league table ----

export interface TableMatch {
  homeId: string;
  awayId: string;
  status: ChampionsMatchStatus;
  homeGoals: number;
  awayGoals: number;
  homeCards: number;
  awayCards: number;
  decidedBy: ChampionsDecision | null;
}

export interface TableRow {
  id: string;
  rank: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

/**
 * UEFA's order (Article 18): points, goal difference, goals, away goals, wins, away wins,
 * then the opponents' points, goal difference and goals, then discipline (wrong attempts
 * here) and the coefficient (the draw seeding here).
 */
export function leagueTable(players: { id: string; seed: number | null }[], matches: TableMatch[]): TableRow[] {
  const stats = new Map(
    players.map((p) => [
      p.id,
      {
        id: p.id,
        seed: p.seed ?? Infinity,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
        awayGoals: 0,
        awayWins: 0,
        cards: 0,
        opponents: [] as string[],
      },
    ])
  );
  for (const m of matches) {
    const home = stats.get(m.homeId);
    const away = stats.get(m.awayId);
    if (m.status !== "FINISHED" || !home || !away) continue;
    for (const [me, other, scored, conceded, cards] of [
      [home, away, m.homeGoals, m.awayGoals, m.homeCards],
      [away, home, m.awayGoals, m.homeGoals, m.awayCards],
    ] as const) {
      me.played++;
      me.goalsFor += scored;
      me.goalsAgainst += conceded;
      me.cards += cards;
      me.opponents.push(other.id);
      if (me === away) me.awayGoals += scored;
      if (scored > conceded) {
        me.won++;
        me.points += 3;
        if (me === away) me.awayWins++;
      } else if (scored < conceded || m.decidedBy === "VOID") {
        // Nobody turned up: a defeat for both.
        me.lost++;
      } else {
        me.drawn++;
        me.points++;
      }
    }
  }
  const keys = [...stats.values()].map((s) => {
    const faced = s.opponents.flatMap((id) => stats.get(id) ?? []);
    const sum = (of: (o: typeof s) => number) => faced.reduce((total, o) => total + of(o), 0);
    return {
      row: s,
      // Compared left to right, higher first.
      key: [
        s.points,
        s.goalsFor - s.goalsAgainst,
        s.goalsFor,
        s.awayGoals,
        s.won,
        s.awayWins,
        sum((o) => o.points),
        sum((o) => o.goalsFor - o.goalsAgainst),
        sum((o) => o.goalsFor),
        -s.cards,
      ],
    };
  });
  keys.sort((a, b) => {
    const i = a.key.findIndex((value, k) => value !== b.key[k]);
    return i >= 0 ? b.key[i] - a.key[i] : a.row.seed - b.row.seed;
  });
  return keys.map(({ row }, i) => ({
    id: row.id,
    rank: i + 1,
    played: row.played,
    won: row.won,
    drawn: row.drawn,
    lost: row.lost,
    goalsFor: row.goalsFor,
    goalsAgainst: row.goalsAgainst,
    points: row.points,
  }));
}

// ---- The knockouts ----

const ROUND_ORDER: ChampionsRound[] = ["PLAYOFF", "R16", "QF", "SF", "FINAL"];
const FIRST_ROUND: Record<number, ChampionsRound> = { 16: "R16", 8: "QF", 4: "SF", 2: "FINAL" };

export const ROUND_LABEL: Record<ChampionsRound, string> = {
  LEAGUE: "The Leaves (league)",
  PLAYOFF: "Play-offs",
  R16: BRACKET_ROUND[16],
  QF: BRACKET_ROUND[8],
  SF: BRACKET_ROUND[4],
  FINAL: BRACKET_ROUND[2],
};

type Knockout = Pick<LeagueSettings, "bracket" | "playoffs">;

/** The rounds of an edition, in order. */
export function knockoutRounds({ bracket, playoffs }: Knockout): ChampionsRound[] {
  const main = ROUND_ORDER.slice(ROUND_ORDER.indexOf(FIRST_ROUND[bracket]));
  return playoffs ? ["PLAYOFF", ...main] : main;
}

export function roundAfter(round: ChampionsRound, knockout: Knockout): ChampionsRound | null {
  const rounds = knockoutRounds(knockout);
  return rounds[rounds.indexOf(round) + 1] ?? null;
}

/** Matches in each round: every play-off feeds one tie of the round after it. */
export function tiesIn(round: ChampionsRound, { bracket }: Knockout): number {
  if (round === "PLAYOFF") return bracket / 2;
  return bracket >> (ROUND_ORDER.indexOf(round) - ROUND_ORDER.indexOf(FIRST_ROUND[bracket]) + 1);
}

/**
 * UEFA's bracket, in league places. Ranks are paired (1/2, 3/4, ...) and a coin decides
 * which of a pair goes to which half, so 1 and 2 can only meet in the final. In a bracket
 * of 16 with play-offs, ranks 1/2 wait for the winners of 15/16 against 17/18, and so on;
 * without play-offs they meet 15/16 directly. A better place earns an easier path.
 */
export function drawBracket({ bracket, playoffs }: Knockout, rng: () => number) {
  /** `direct` waits for the winner of this play-off; null when there are no play-offs. */
  const ties: { slot: number; direct: number | null; home: number; away: number }[] = [];
  if (bracket === 2) return [{ slot: 0, direct: null, home: 1, away: 2 }];
  const pairs = bracket / 4;
  // Inside a half the best pair meets the weakest one next.
  const order = pairs === 4 ? [0, 3, 1, 2] : Array.from({ length: pairs }, (_, i) => i);
  const flip = (first: number) => (rng() < 0.5 ? [first, first + 1] : [first + 1, first]);
  order.forEach((pair, i) => {
    const top = flip(2 * pair + 1);
    const middle = flip(bracket - 2 * pair - 1);
    const low = flip(bracket + 2 * pair + 1);
    for (const half of [0, 1]) {
      ties.push({
        slot: half * pairs + i,
        direct: playoffs ? top[half] : null,
        home: playoffs ? middle[half] : top[half],
        away: playoffs ? low[half] : middle[half],
      });
    }
  });
  return ties.sort((a, b) => a.slot - b.slot);
}

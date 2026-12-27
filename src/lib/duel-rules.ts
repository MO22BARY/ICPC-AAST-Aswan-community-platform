// src/lib/duel-rules.ts
// How a duel is judged, between two players or between teams. Pure functions only, shared
// by the API, the page and the test suite: Codeforces and the database stay outside.

export type DuelRulesKey = "ICPC" | "LOCKOUT" | "SPRINT" | "FREESTYLE";
/** In a freestyle duel the players set problems for each other, which needs two of them. */
export type TeamDuelRulesKey = Exclude<DuelRulesKey, "FREESTYLE">;

export const TEAM_COUNTS = [2, 3, 4, 5, 6] as const;
export const TEAM_SIZES = [2, 3, 4, 5, 6] as const;
export const MAX_PROBLEMS = 10;
/** How long a posted duel waits for somebody to take it. After that its host is no longer sitting there ready. */
export const LOBBY_HOURS = 6;
export const DUEL_MINUTES = { min: 5, max: 300 } as const;
export const SPRINT_MINUTES = [3, 5, 10, 15, 20, 30] as const;

/** Added to the time for every wrong try on a problem that was solved in the end. */
export const WRONG_TRY_MINUTES = 20;

export const DUEL_RULES: Record<
  DuelRulesKey,
  { label: string; summary: string; problemCount: number; durationMinutes: number }
> = {
  ICPC: {
    label: "ICPC",
    summary: `Most solved wins. Ties go to the lower penalty: minutes to each accept, +${WRONG_TRY_MINUTES} per wrong try. Ends early when the leader can't be caught.`,
    problemCount: 3,
    durationMinutes: 60,
  },
  LOCKOUT: {
    label: "Lockout",
    summary: "First to solve a problem takes its points. Harder problems are worth more. Ends early when the leader can't be caught.",
    problemCount: 3,
    durationMinutes: 45,
  },
  SPRINT: {
    label: "Sprint",
    summary: "Lockout, one problem at a time. The next one opens when somebody solves it, or when its time is up.",
    problemCount: 3,
    durationMinutes: 30,
  },
  FREESTYLE: {
    label: "Freestyle",
    summary: "One random problem for both, plus one you set for each other. Scored like ICPC.",
    problemCount: 1,
    durationMinutes: 60,
  },
};

/** Every solve counts for whoever made it, instead of locking the problem. */
export const everySolveCounts = (rules: DuelRulesKey) => rules === "ICPC" || rules === "FREESTYLE";

export const teamName = (team: number) => `Team ${team + 1}`;

/** Codeforces' own topics. "interactive" has a switch of its own. */
export const CF_TAGS = [
  "2-sat", "binary search", "bitmasks", "brute force", "chinese remainder theorem", "combinatorics",
  "communication", "constructive algorithms", "data structures", "dfs and similar", "divide and conquer",
  "dp", "dsu", "expression parsing", "fft", "flows", "games", "geometry", "graph matchings", "graphs",
  "greedy", "hashing", "implementation", "interactive", "math", "matrices", "meet-in-the-middle",
  "number theory", "probabilities", "schedules", "shortest paths", "sortings", "string suffix structures",
  "strings", "ternary search", "trees", "two pointers",
] as const;

export const FIRST_YEAR = 2010;

/**
 * Reads a problem out of what people paste: "1900A", "1900/A" or any Codeforces link to it.
 * Returns the id we use everywhere, such as "1900A".
 */
export function parseProblemId(text: string): string | null {
  const link = /codeforces\.com\/(?:contest\/(\d+)\/problem|problemset\/problem\/(\d+))\/([a-z]\d?)\b/i.exec(text);
  const plain = /^\s*(\d{1,5})\s*[/\- ]?\s*([a-z]\d?)\s*$/i.exec(text);
  if (link) return `${Number(link[1] ?? link[2])}${link[3].toUpperCase()}`;
  return plain ? `${Number(plain[1])}${plain[2].toUpperCase()}` : null;
}

/** Splits a pasted list; `bad` holds the entries that name no problem. */
export function parseProblemList(text: string): { ids: string[]; bad: string[] } {
  const entries = text.split(/[\n,;]+/).map((t) => t.trim()).filter(Boolean);
  const ids = entries.map(parseProblemId);
  return {
    ids: [...new Set(ids.filter((id): id is string => id !== null))],
    bad: entries.filter((_, i) => ids[i] === null),
  };
}

/** When the scoreboard freezes, or null when it never does. */
export function freezesAt(d: { mode: DuelRulesKey; freezeMinutes: number; endsAt: Date | null }): number | null {
  return d.endsAt && d.freezeMinutes > 0 && everySolveCounts(d.mode) ? d.endsAt.getTime() - d.freezeMinutes * 60_000 : null;
}

/** Codeforces needs a moment to list a submission sent in the last second. */
export const SETTLE_MS = 20_000;
/** A verdict still missing this long after the end no longer holds the result back. */
export const VERDICT_WAIT_MS = 10 * 60_000;

export interface DuelJudgeInput {
  rules: DuelRulesKey;
  teams: number;
  /** In playing order. `team` marks a problem that is for one side only. */
  problems: { id: string; points: number; team?: number | null }[];
  submissions: { problemId: string; playerId: string; cfId: number; ok: boolean; sentAt: number }[];
  players: { id: string; team: number; leftAt: number | null; checkedAt: number | null }[];
  startedAt: number;
  endsAt: number;
  /** Sprint only. */
  minutesPerProblem?: number | null;
  now: number;
}

export interface TeamCell {
  /** Wrong tries before the solve, or all of them while there is none. */
  wrong: number;
  /** The side's own first solve; when problems lock it may have come too late. */
  solvedAt: number | null;
  solvedBy: string | null;
  /** Whether that solve counts. */
  counts: boolean;
}

export interface TeamStanding {
  team: number;
  /** Shared by sides that nothing separates. */
  place: number;
  solved: number;
  points: number;
  /** ICPC time in minutes, wrong tries included. */
  penalty: number;
  /** Only the problems this side has to solve. */
  cells: Record<string, TeamCell>;
}

export interface DuelVerdict {
  /** Best side first. */
  standings: TeamStanding[];
  /** Sprint: how many problems have been opened so far. Everything, under the other rules. */
  opened: number;
  /** Sprint: when the open problem gives way to the next one. */
  closesAt: number | null;
  /** Decided, and only waiting for Codeforces to list everything sent before that. */
  settling: boolean;
  over: boolean;
  winner: number | null;
  ending: "played" | "time" | "walkover" | null;
}

export function judgeDuel(input: DuelJudgeInput): DuelVerdict {
  const { problems, players, startedAt, endsAt, now } = input;
  // Sprints from before problems opened one by one showed them all, and were locked like a lockout.
  const rules = input.rules === "SPRINT" && !input.minutesPerProblem ? "LOCKOUT" : input.rules;
  const icpc = everySolveCounts(rules);
  const isFor = (problem: { team?: number | null }, team: number) => problem.team == null || problem.team === team;

  const playerOf = new Map(players.map((p) => [p.id, p]));
  // Codeforces stamps whole seconds, so the first one counts from its beginning.
  const from = Math.floor(startedAt / 1000) * 1000;
  // The submission id settles two solves in the same second.
  const played = input.submissions
    .filter((s) => {
      const player = playerOf.get(s.playerId);
      const until = Math.min(endsAt, player?.leftAt ?? Infinity);
      return player && s.sentAt >= from && s.sentAt <= until;
    })
    .sort((a, b) => a.sentAt - b.sentAt || a.cfId - b.cfId);

  const rows = Array.from({ length: input.teams }, (_, team): TeamStanding => ({
    team,
    place: 0,
    solved: 0,
    points: 0,
    penalty: 0,
    cells: Object.fromEntries(
      problems
        .filter((p) => isFor(p, team))
        .map((p) => [p.id, { wrong: 0, solvedAt: null, solvedBy: null, counts: false }])
    ),
  }));

  /** Points nobody can win any more: taken, or skipped when a sprint moved on. */
  let gone = 0;
  let lastSolve = 0;
  let opened = problems.length;
  let closesAt: number | null = null;
  let opensAt = from;
  for (const [i, problem] of problems.entries()) {
    const limit = rules === "SPRINT" ? opensAt + (input.minutesPerProblem ?? 0) * 60_000 : Infinity;
    let owner: number | null = null;
    let ownedAt = 0;
    for (const s of played) {
      if (s.problemId !== problem.id || s.sentAt < opensAt || s.sentAt > limit) continue;
      const row = rows[playerOf.get(s.playerId)!.team];
      const cell = row?.cells[problem.id];
      if (!cell || cell.solvedAt !== null) continue;
      if (!s.ok) {
        cell.wrong++;
        continue;
      }
      cell.solvedAt = s.sentAt;
      cell.solvedBy = s.playerId;
      cell.counts = icpc || owner === null;
      if (!cell.counts) continue;
      if (owner === null) {
        owner = row.team;
        ownedAt = s.sentAt;
      }
      row.solved++;
      row.points += problem.points;
      row.penalty += Math.max(0, Math.floor((s.sentAt - startedAt) / 60_000)) + WRONG_TRY_MINUTES * cell.wrong;
      lastSolve = Math.max(lastSolve, s.sentAt);
    }
    if (owner !== null) gone += problem.points;
    if (rules !== "SPRINT") continue;
    if (owner === null && now < limit) {
      opened = i + 1;
      closesAt = limit;
      break;
    }
    if (owner === null) gone += problem.points;
    opensAt = owner === null ? limit : ownedAt;
  }

  /** Compared left to right, higher first. */
  const key = (row: TeamStanding) => (icpc ? [row.solved, -row.penalty] : [row.points]);
  const compare = (a: TeamStanding, b: TeamStanding) => {
    const [ka, kb] = [key(a), key(b)];
    const i = ka.findIndex((value, k) => value !== kb[k]);
    return i < 0 ? 0 : kb[i] - ka[i];
  };
  rows.sort((a, b) => compare(a, b) || a.team - b.team);
  rows.forEach((row, i) => {
    row.place = i > 0 && compare(rows[i - 1], row) === 0 ? rows[i - 1].place : i + 1;
  });

  // Nothing is final until everybody's submissions have been read past the moment in question.
  const readUpTo = Math.min(
    ...players.map((p) =>
      p.leftAt !== null && (p.checkedAt ?? 0) >= p.leftAt + SETTLE_MS ? Infinity : (p.checkedAt ?? 0)
    )
  );
  const present = new Set(players.filter((p) => p.leftAt === null).map((p) => p.team));
  const total = problems.reduce((sum, p) => sum + p.points, 0);
  const everythingSolved =
    problems.length > 0 &&
    (icpc
      ? rows.filter((r) => present.has(r.team)).every((r) => r.solved === Object.keys(r.cells).length)
      : problems.every((p) => rows.some((r) => r.cells[p.id]?.counts)));
  /** ICPC: whether anybody could still draw level by solving all they have left right after `from`. */
  const catchable = (from: number) =>
    rows.slice(1).some((row) => {
      const best = { ...row };
      for (const cell of present.has(row.team) ? Object.values(row.cells) : []) {
        if (cell.solvedAt !== null) continue;
        best.solved++;
        best.penalty += Math.max(0, Math.floor((from - startedAt) / 60_000)) + WRONG_TRY_MINUTES * cell.wrong;
      }
      return compare(rows[0], best) >= 0;
    });
  // The last problem of a sprint can run out of time before the longest possible duel does.
  const end = rules === "SPRINT" && closesAt === null ? Math.min(endsAt, opensAt) : endsAt;

  const decided = (from: number) =>
    icpc ? !catchable(from) : rows[0].points > (rows[1]?.points ?? 0) + total - gone;
  // A solve sent after the last reading may be on its way, so ICPC is decided only up to there.
  const clinched = decided(readUpTo - SETTLE_MS) && !(icpc && readUpTo >= end + SETTLE_MS);

  const ending: DuelVerdict["ending"] =
    present.size <= 1
      ? "walkover"
      : (everythingSolved || clinched) && readUpTo >= lastSolve + SETTLE_MS
        ? "played"
        : readUpTo >= end + SETTLE_MS
          ? "time"
          : null;

  const leads = rows[0].solved > 0 && rows[1]?.place !== 1;
  const winner = ending === null ? null : ending === "walkover" ? ([...present][0] ?? null) : leads ? rows[0].team : null;
  if (ending === "walkover" && winner !== null) {
    // Whoever stayed is first, and the teams that left keep their order behind.
    rows.sort((a, b) => Number(b.team === winner) - Number(a.team === winner));
    rows.forEach((row, i) => {
      row.place = i > 1 && compare(rows[i - 1], row) === 0 ? rows[i - 1].place : i + 1;
    });
  }
  return {
    standings: rows,
    opened,
    closesAt,
    settling: ending === null && (everythingSolved || decided(now)),
    over: ending !== null,
    winner,
    ending,
  };
}

/**
 * What one side may see while the scoreboard is frozen: its own tries, and of the others
 * only that something was sent. `hidden` counts those by side and problem.
 */
export function freezeFor(input: DuelJudgeInput, frozenAt: number | null, side: number | null) {
  const hidden: Record<string, number> = {};
  if (frozenAt === null || input.now < frozenAt) return { input, frozen: false, hidden };
  const teamOf = new Map(input.players.map((p) => [p.id, p.team]));
  const submissions = input.submissions.filter((s) => {
    const team = teamOf.get(s.playerId);
    if (team === side || s.sentAt < frozenAt) return true;
    const cell = `${team}:${s.problemId}`;
    hidden[cell] = (hidden[cell] ?? 0) + 1;
    return false;
  });
  return { input: { ...input, submissions }, frozen: true, hidden };
}

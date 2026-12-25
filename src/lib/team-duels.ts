// src/lib/team-duels.ts
// How a team duel is judged. Pure functions only, shared by the API, the page and the
// test suite: Codeforces and the database stay outside.

export type TeamDuelRulesKey = "ICPC" | "LOCKOUT";

export const TEAM_COUNTS = [2, 3, 4, 5, 6] as const;
export const TEAM_SIZES = [2, 3, 4, 5, 6] as const;
export const TEAM_PROBLEM_COUNTS = [3, 4, 5, 6, 8, 10] as const;
export const TEAM_DURATIONS = [30, 45, 60, 90, 120, 180] as const;

/** Added to a team's time for every wrong try on a problem it went on to solve. */
export const WRONG_TRY_MINUTES = 20;

export const TEAM_RULES: Record<TeamDuelRulesKey, { label: string; summary: string }> = {
  ICPC: {
    label: "ICPC",
    summary: `Every team can solve every problem. Most solved wins. Ties go to the lower time, +${WRONG_TRY_MINUTES} min per wrong try.`,
  },
  LOCKOUT: {
    label: "Lockout",
    summary: "The first team to solve a problem takes its points and locks it. Most points wins.",
  },
};

export const teamName = (team: number) => `Team ${team + 1}`;

/** Codeforces needs a moment to list a submission sent in the last second. */
export const SETTLE_MS = 20_000;

export interface TeamDuelJudgeInput {
  rules: TeamDuelRulesKey;
  teams: number;
  problems: { id: string; points: number }[];
  submissions: { problemId: string; playerId: string; cfId: number; ok: boolean; sentAt: number }[];
  players: { id: string; team: number; leftAt: number | null; checkedAt: number | null }[];
  startedAt: number;
  endsAt: number;
}

export interface TeamCell {
  /** Wrong tries before the solve, or all of them while there is none. */
  wrong: number;
  /** The team's own first solve; under Lockout it may have come too late. */
  solvedAt: number | null;
  solvedBy: string | null;
  /** Whether that solve counts for the team. */
  counts: boolean;
}

export interface TeamStanding {
  team: number;
  /** Shared by teams that nothing separates. */
  place: number;
  solved: number;
  points: number;
  /** ICPC time in minutes, wrong tries included. */
  penalty: number;
  cells: Record<string, TeamCell>;
}

export interface TeamDuelVerdict {
  /** Best team first. */
  standings: TeamStanding[];
  over: boolean;
  winner: number | null;
  ending: "played" | "time" | "walkover" | null;
}

export function judgeTeamDuel(input: TeamDuelJudgeInput): TeamDuelVerdict {
  const { rules, problems, players, startedAt, endsAt } = input;
  const teamOf = new Map(players.map((p) => [p.id, p]));
  // Codeforces stamps whole seconds, so the first one counts from its beginning.
  const from = Math.floor(startedAt / 1000) * 1000;
  // The submission id settles two solves in the same second.
  const played = input.submissions
    .filter((s) => {
      const player = teamOf.get(s.playerId);
      const until = Math.min(endsAt, player?.leftAt ?? Infinity);
      return player && s.sentAt >= from && s.sentAt <= until;
    })
    .sort((a, b) => a.sentAt - b.sentAt || a.cfId - b.cfId);

  const rows = Array.from({ length: input.teams }, (_, team) => ({
    team,
    place: 0,
    solved: 0,
    points: 0,
    penalty: 0,
    lastSolve: 0,
    cells: Object.fromEntries(
      problems.map((p): [string, TeamCell] => [p.id, { wrong: 0, solvedAt: null, solvedBy: null, counts: false }])
    ),
  }));

  let taken = 0;
  let lastSolve = 0;
  for (const problem of problems) {
    let owner: number | null = null;
    for (const s of played) {
      if (s.problemId !== problem.id) continue;
      const row = rows[teamOf.get(s.playerId)!.team];
      const cell = row?.cells[problem.id];
      if (!cell || cell.solvedAt !== null) continue;
      if (!s.ok) {
        cell.wrong++;
        continue;
      }
      cell.solvedAt = s.sentAt;
      cell.solvedBy = s.playerId;
      cell.counts = rules === "ICPC" || owner === null;
      if (!cell.counts) continue;
      owner ??= row.team;
      row.solved++;
      row.points += problem.points;
      row.penalty += Math.max(0, Math.floor((s.sentAt - startedAt) / 60_000)) + WRONG_TRY_MINUTES * cell.wrong;
      row.lastSolve = Math.max(row.lastSolve, s.sentAt);
      lastSolve = Math.max(lastSolve, s.sentAt);
    }
    if (owner !== null) taken += problem.points;
  }

  /** Compared left to right, higher first. */
  const key = (row: (typeof rows)[number]) =>
    rules === "ICPC" ? [row.solved, -row.penalty, -row.lastSolve] : [row.points];
  const compare = (a: (typeof rows)[number], b: (typeof rows)[number]) => {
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
    (rules === "ICPC"
      ? rows.filter((r) => present.has(r.team)).every((r) => r.solved === problems.length)
      : taken === total);
  const clinched = rules === "LOCKOUT" && rows[0].points > (rows[1]?.points ?? 0) + total - taken;

  const ending: TeamDuelVerdict["ending"] =
    present.size <= 1
      ? "walkover"
      : (everythingSolved || clinched) && readUpTo >= lastSolve + SETTLE_MS
        ? "played"
        : readUpTo >= endsAt + SETTLE_MS
          ? "time"
          : null;

  const alone = rows[0].solved > 0 && rows[1]?.place !== 1;
  const winner = ending === null ? null : ending === "walkover" ? ([...present][0] ?? null) : alone ? rows[0].team : null;
  if (ending === "walkover" && winner !== null) {
    // Whoever stayed is first, and the teams that left keep their order behind.
    rows.sort((a, b) => Number(b.team === winner) - Number(a.team === winner));
    rows.forEach((row, i) => {
      row.place = i > 1 && compare(rows[i - 1], row) === 0 ? rows[i - 1].place : i + 1;
    });
  }
  return {
    standings: rows.map(({ lastSolve: _, ...row }) => row),
    over: ending !== null,
    winner,
    ending,
  };
}

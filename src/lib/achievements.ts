// src/lib/achievements.ts
// Pure, deterministic Solve Streak & Collectible Achievement Badges engine.
// Every streak day, badge unlock, earned date, and progress counter is derived
// strictly from real solves, attendance, XP ledger rows, and verified handles
// on Cairo civil time — never fabricated.

import { cairoDateString, labClockParts } from "@/lib/server-time";
import { COMMUNITY } from "@/config/community";

export interface SolveStreakSummary {
  /** Consecutive Cairo lab days ending today or yesterday. */
  currentStreak: number;
  /** Longest consecutive run of Cairo lab days ever recorded. */
  longestStreak: number;
  /** True when at least one solve was recorded on today's Cairo lab day. */
  solvedToday: boolean;
  /** Total distinct Cairo lab days with at least one solve. */
  activeDays: number;
}

export type BadgeTone =
  | "gold"
  | "amber"
  | "emerald"
  | "sky"
  | "teal"
  | "violet"
  | "indigo"
  | "slate"
  | "rose";

export type BadgeIconKey =
  | "flame"
  | "trophy"
  | "check"
  | "zap"
  | "award"
  | "shield"
  | "moon"
  | "sparkles"
  | "target"
  | "swords";

export type BadgeShape =
  | "royal-coin"
  | "triangle-pin"
  | "hex-crest"
  | "octagon-seal"
  | "shield-crest"
  | "diamond-prism"
  | "night-coin"
  | "pioneer-coin"
  | "duel-crest"
  | "duel-champion";

export interface AchievementBadge {
  id: string;
  label: string;
  tagline: string;
  description: string;
  milestone: string;
  /** Real Cairo calendar date (YYYY-MM-DD) when the qualifying record occurred, or null. */
  earnedOn: string | null;
  ringText: string;
  centerLabel?: string;
  tone: BadgeTone;
  icon: BadgeIconKey;
  shape: BadgeShape;
  earned: boolean;
  progress?: {
    current: number;
    target: number;
    unit: string;
  };
}

export interface AchievementInput {
  solves: { solvedAt: Date }[];
  streak: SolveStreakSummary;
  isHandleVerified: boolean;
  attendedSessions: number;
  completedSheets: number;
  puzzlesSolved: number;
  communityRank: number | null;
  duelWins?: number;
  /** Optional real timestamps for exact "Earned on" dates. */
  timestamps?: {
    firstSheetCompletedAt?: Date | null;
    firstPuzzleSolvedAt?: Date | null;
    fourthAttendanceAt?: Date | null;
    handleVerifiedAt?: Date | null;
    accountCreatedAt?: Date | null;
    firstDuelWinAt?: Date | null;
    fifthDuelWinAt?: Date | null;
  };
}

/** Shift a YYYY-MM-DD calendar date by `deltaDays` (pure Gregorian calendar math). */
function shiftIsoDay(isoDay: string, deltaDays: number): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Compute current and longest solve streaks on the Cairo lab calendar.
 * A streak stays alive if the trainee solved today OR yesterday (so nobody
 * loses a streak at 00:01 Cairo time before solving today's problem).
 */
export function computeSolveStreak(
  solves: { solvedAt: Date }[],
  now: Date = new Date()
): SolveStreakSummary {
  if (solves.length === 0) {
    return { currentStreak: 0, longestStreak: 0, solvedToday: false, activeDays: 0 };
  }

  const daySet = new Set<string>();
  for (const s of solves) {
    daySet.add(cairoDateString(s.solvedAt));
  }

  const sortedDays = Array.from(daySet).sort();
  const today = cairoDateString(now);
  const yesterday = shiftIsoDay(today, -1);
  const solvedToday = daySet.has(today);

  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < sortedDays.length; i++) {
    if (i === 0) {
      run = 1;
    } else {
      const expectedNext = shiftIsoDay(sortedDays[i - 1], 1);
      run = sortedDays[i] === expectedNext ? run + 1 : 1;
    }
    if (run > longestStreak) longestStreak = run;
  }

  let currentStreak = 0;
  let cursor = solvedToday ? today : daySet.has(yesterday) ? yesterday : null;
  while (cursor && daySet.has(cursor)) {
    currentStreak++;
    cursor = shiftIsoDay(cursor, -1);
  }

  return {
    currentStreak,
    longestStreak,
    solvedToday,
    activeDays: sortedDays.length,
  };
}

/** Find the Cairo date when the trainee first reached a consecutive streak of `target` days. */
function firstStreakDay(solves: { solvedAt: Date }[], target: number): string | null {
  if (solves.length === 0) return null;
  const sortedDays = Array.from(new Set(solves.map((s) => cairoDateString(s.solvedAt)))).sort();
  let run = 0;
  for (let i = 0; i < sortedDays.length; i++) {
    if (i === 0) {
      run = 1;
    } else {
      run = sortedDays[i] === shiftIsoDay(sortedDays[i - 1], 1) ? run + 1 : 1;
    }
    if (run >= target) return sortedDays[i];
  }
  return null;
}

/**
 * Build the complete 8-badge collectible catalog (both earned and locked with real progress).
 */
export function computeAchievementCatalog(input: AchievementInput): AchievementBadge[] {
  const solvesAsc = [...input.solves].sort(
    (a, b) => a.solvedAt.getTime() - b.solvedAt.getTime()
  );
  const ts = input.timestamps;

  const isTop3 = input.communityRank !== null && input.communityRank <= 3;
  const top3Badge: AchievementBadge = {
    id: "top_3",
    label:
      input.communityRank === 1
        ? "Rank #1 Champion"
        : isTop3
          ? `Top ${input.communityRank} Podium`
          : "Top 3 Podium",
    tagline:
      input.communityRank === 1
        ? "Leading the pack at the summit of Winter Camp."
        : "Standing among the top three competitors in the community.",
    description: isTop3
      ? `Currently ranked #${input.communityRank} on the community XP scoreboard.`
      : "Reach Top 3 on the community XP scoreboard.",
    milestone: isTop3 ? `Rank #${input.communityRank}` : "Top 3 Required",
    earnedOn: isTop3 ? cairoDateString(new Date()) : null,
    ringText: `${COMMUNITY.name.toUpperCase()} • WINTER CAMP CHAMPION •`,
    centerLabel: isTop3 ? `#${input.communityRank}` : "TOP 3",
    tone: "gold",
    icon: "trophy",
    shape: "royal-coin",
    earned: isTop3,
  };

  const streakTier = input.streak.longestStreak >= 7 ? 7 : 3;
  const streakEarned = input.streak.longestStreak >= 3;
  const streakBadge: AchievementBadge = {
    id: input.streak.longestStreak >= 7 ? "streak_7" : "streak_3",
    label: input.streak.longestStreak >= 7 ? "7-Day Fire" : "3-Day Streak",
    tagline:
      input.streak.longestStreak >= 7
        ? "Relentless consistency — seven straight days of Accepted verdicts."
        : "Momentum built one Accepted submission at a time.",
    description: streakEarned
      ? `Solved problems for ${input.streak.longestStreak} consecutive Cairo lab days.`
      : "Solve at least 1 curriculum problem for 3 consecutive Cairo lab days.",
    milestone: streakEarned
      ? `${input.streak.longestStreak}-Day Best`
      : `${input.streak.longestStreak} / 3 Days`,
    earnedOn: streakEarned ? firstStreakDay(solvesAsc, streakTier) : null,
    ringText: "CONSISTENCY • DAILY SOLVE STREAK •",
    centerLabel: `${Math.max(input.streak.longestStreak, 3)}D`,
    tone: "amber",
    icon: "flame",
    shape: "triangle-pin",
    earned: streakEarned,
    progress: {
      current: Math.min(input.streak.longestStreak, streakTier),
      target: streakTier,
      unit: "days",
    },
  };

  const solveCount = solvesAsc.length;
  const solveId =
    solveCount >= 100 ? "solves_100" : solveCount >= 25 ? "solves_25" : "first_solve";
  const solveTarget = solveCount >= 100 ? 100 : solveCount >= 25 ? 25 : 1;
  const solveMilestoneDate =
    solveCount >= 100
      ? cairoDateString(solvesAsc[99].solvedAt)
      : solveCount >= 25
        ? cairoDateString(solvesAsc[24].solvedAt)
        : solveCount >= 1
          ? cairoDateString(solvesAsc[0].solvedAt)
          : null;
  const solveBadge: AchievementBadge = {
    id: solveId,
    label:
      solveCount >= 100 ? "Century Club" : solveCount >= 25 ? "25+ Solves" : "First AC",
    tagline:
      solveCount >= 100
        ? "One hundred problems conquered on Codeforces."
        : solveCount >= 25
          ? "Sharpening algorithmic instincts across dozens of problems."
          : "The very first green Accepted verdict of the journey.",
    description:
      solveCount >= 1
        ? `Solved ${solveCount} curriculum ${solveCount === 1 ? "problem" : "problems"} on Codeforces.`
        : "Solve your first assigned curriculum problem on Codeforces.",
    milestone: solveCount >= 1 ? `${solveCount} Solves` : "0 / 1 Solve",
    earnedOn: solveMilestoneDate,
    ringText: "CODEFORCES JUDGE • ACCEPTED VERDICT •",
    centerLabel: solveCount >= 100 ? "100+" : solveCount >= 25 ? `${solveCount}` : "AC",
    tone: solveCount >= 25 ? "teal" : "emerald",
    icon: solveCount >= 100 ? "award" : solveCount >= 25 ? "target" : "zap",
    shape: "hex-crest",
    earned: solveCount >= 1,
    progress: {
      current: Math.min(solveCount, solveTarget),
      target: solveTarget,
      unit: "solves",
    },
  };

  const sheetEarned = input.completedSheets >= 1;
  const sheetBadge: AchievementBadge = {
    id: "sheet_crusher",
    label:
      input.completedSheets > 1
        ? `${input.completedSheets}× Sheet Crusher`
        : "Sheet Crusher",
    tagline: "Every single problem in the sheet — cleared to 100%.",
    description: sheetEarned
      ? `Completed ${input.completedSheets} training ${
          input.completedSheets === 1 ? "sheet" : "sheets"
        } 100%.`
      : "Complete 100% of any assigned training sheet.",
    milestone: sheetEarned ? `${input.completedSheets}× 100%` : "0 / 1 Sheet",
    earnedOn:
      sheetEarned && ts?.firstSheetCompletedAt
        ? cairoDateString(ts.firstSheetCompletedAt)
        : null,
    ringText: "100% COMPLETION • SHEET CRUSHER •",
    centerLabel: sheetEarned ? `${input.completedSheets}×` : "100%",
    tone: "violet",
    icon: "award",
    shape: "octagon-seal",
    earned: sheetEarned,
    progress: {
      current: Math.min(input.completedSheets, 1),
      target: 1,
      unit: "sheet",
    },
  };

  const attendanceEarned = input.attendedSessions >= 4;
  const attendanceBadge: AchievementBadge = {
    id: "iron_attendance",
    label: "Iron Attendance",
    tagline: "Showing up in the lab when it counts, session after session.",
    description: attendanceEarned
      ? `Attended ${input.attendedSessions} community training sessions.`
      : "Attend 4 community training sessions.",
    milestone: `${input.attendedSessions} Sessions`,
    earnedOn:
      attendanceEarned && ts?.fourthAttendanceAt
        ? cairoDateString(ts.fourthAttendanceAt)
        : null,
    ringText: `${COMMUNITY.shortName.toUpperCase()} LAB • IRON ATTENDANCE •`,
    centerLabel: `${input.attendedSessions}`,
    tone: "indigo",
    icon: "shield",
    shape: "shield-crest",
    earned: attendanceEarned,
    progress: {
      current: Math.min(input.attendedSessions, 4),
      target: 4,
      unit: "sessions",
    },
  };

  const puzzleEarned = input.puzzlesSolved >= 1;
  const puzzleBadge: AchievementBadge = {
    id: "puzzle_mind",
    label: input.puzzlesSolved >= 5 ? "Puzzle Master" : "Puzzle Mind",
    tagline: "Sharp edge-case intuition under the daily Cairo clock.",
    description: puzzleEarned
      ? `Solved ${input.puzzlesSolved} Daily ${
          input.puzzlesSolved === 1 ? "Puzzle" : "Puzzles"
        }.`
      : "Solve your first Daily Puzzle challenge.",
    milestone: puzzleEarned ? `${input.puzzlesSolved} Solved` : "0 / 1 Puzzle",
    earnedOn:
      puzzleEarned && ts?.firstPuzzleSolvedAt
        ? cairoDateString(ts.firstPuzzleSolvedAt)
        : null,
    ringText: "DAILY CHALLENGE • LOGIC & INSIGHT •",
    centerLabel: `${input.puzzlesSolved || 1}`,
    tone: "sky",
    icon: "sparkles",
    shape: "diamond-prism",
    earned: puzzleEarned,
    progress: {
      current: Math.min(input.puzzlesSolved, 1),
      target: 1,
      unit: "puzzle",
    },
  };

  const firstNightSolve = solvesAsc.find((s) => labClockParts(s.solvedAt).hour < 5);
  const nightOwlBadge: AchievementBadge = {
    id: "night_owl",
    label: "Night Owl",
    tagline: "When the campus sleeps, the compiler keeps running.",
    description: firstNightSolve
      ? "Solved a curriculum problem between midnight and 5:00 AM Cairo time."
      : "Solve a problem between 00:00 and 04:59 Cairo time.",
    milestone: firstNightSolve ? "00:00–05:00 Cairo" : "Locked",
    earnedOn: firstNightSolve ? cairoDateString(firstNightSolve.solvedAt) : null,
    ringText: "AFTER MIDNIGHT • CAIRO LAB CLOCK •",
    centerLabel: "AM",
    tone: "slate",
    icon: "moon",
    shape: "night-coin",
    earned: Boolean(firstNightSolve),
  };

  const verifiedDate =
    input.isHandleVerified && (ts?.handleVerifiedAt || ts?.accountCreatedAt)
      ? cairoDateString((ts.handleVerifiedAt ?? ts.accountCreatedAt)!)
      : null;
  const verifiedBadge: AchievementBadge = {
    id: "cf_verified",
    label: "CF Verified",
    tagline: "Here from the start — Codeforces handle verified and synced.",
    description: input.isHandleVerified
      ? "Verified Codeforces handle linked for automatic solve sync."
      : "Verify your Codeforces handle in Settings.",
    milestone: input.isHandleVerified ? "Verified" : "Unlinked",
    earnedOn: verifiedDate,
    ringText: `${COMMUNITY.name.toUpperCase()} • ALL YOU NEED IS CODING •`,
    centerLabel: "CF",
    tone: "sky",
    icon: "check",
    shape: "pioneer-coin",
    earned: input.isHandleVerified,
  };

  const duelWins = input.duelWins ?? 0;
  const duelVictorBadge: AchievementBadge = {
    id: "duel_victor",
    label: "Duel Victor",
    tagline: "First blood in the 1v1 Codeforces Arena.",
    description:
      duelWins >= 1
        ? `Won ${duelWins} live 1v1 Codeforces ${duelWins === 1 ? "duel" : "duels"}.`
        : "Win your first 1v1 Codeforces duel in the Arena.",
    milestone: duelWins >= 1 ? `${duelWins}W` : "0/1 win",
    earnedOn: duelWins >= 1 && ts?.firstDuelWinAt ? cairoDateString(ts.firstDuelWinAt) : null,
    ringText: "1V1 ARENA VICTOR • CODEFORCES DUELS •",
    centerLabel: duelWins >= 1 ? `${duelWins}W` : "1W",
    tone: "rose",
    icon: "swords",
    shape: "duel-crest",
    earned: duelWins >= 1,
    progress: { current: Math.min(duelWins, 1), target: 1, unit: "win" },
  };

  const duelGladiatorBadge: AchievementBadge = {
    id: "duel_gladiator",
    label: "Arena Gladiator",
    tagline: "Battle-tested across five victorious 1v1 Codeforces duels.",
    description:
      duelWins >= 5
        ? `Claimed ${duelWins} victories in the 1v1 Codeforces Arena.`
        : "Win 5 live 1v1 Codeforces duels to earn the Gladiator crest.",
    milestone: duelWins >= 5 ? `${duelWins}W` : `${duelWins}/5 wins`,
    earnedOn: duelWins >= 5 && ts?.fifthDuelWinAt ? cairoDateString(ts.fifthDuelWinAt) : null,
    ringText: "ARENA GLADIATOR • 5+ DUEL VICTORIES •",
    centerLabel: duelWins >= 5 ? `${duelWins}W` : "5W",
    tone: "gold",
    icon: "swords",
    shape: "duel-champion",
    earned: duelWins >= 5,
    progress: { current: Math.min(duelWins, 5), target: 5, unit: "wins" },
  };

  return [
    top3Badge,
    duelGladiatorBadge,
    duelVictorBadge,
    streakBadge,
    solveBadge,
    sheetBadge,
    attendanceBadge,
    puzzleBadge,
    nightOwlBadge,
    verifiedBadge,
  ];
}

/**
 * Derive only earned achievement badges strictly from real activity records.
 */
export function computeAchievementBadges(input: AchievementInput): AchievementBadge[] {
  return computeAchievementCatalog(input).filter((badge) => badge.earned);
}

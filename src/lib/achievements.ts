// src/lib/achievements.ts
// Pure, deterministic Solve Streak & Achievement Badges engine.
// Every metric is derived strictly from real solves, attendance, XP ledger rows,
// and verified handle data — on Cairo civil time, never browser timezone.

import { cairoDateString, labClockParts } from "@/lib/server-time";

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
  | "slate";

export type BadgeIconKey =
  | "flame"
  | "trophy"
  | "check"
  | "zap"
  | "award"
  | "shield"
  | "moon"
  | "sparkles"
  | "target";

export interface AchievementBadge {
  id: string;
  label: string;
  description: string;
  tone: BadgeTone;
  icon: BadgeIconKey;
}

export interface AchievementInput {
  solves: { solvedAt: Date }[];
  streak: SolveStreakSummary;
  isHandleVerified: boolean;
  attendedSessions: number;
  completedSheets: number;
  puzzlesSolved: number;
  communityRank: number | null;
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

  // Longest consecutive run across all recorded days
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

  // Current streak: walk backwards from today (if solved today) or yesterday (grace window)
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

/**
 * Derive earned achievement badges strictly from real activity records.
 */
export function computeAchievementBadges(input: AchievementInput): AchievementBadge[] {
  const badges: AchievementBadge[] = [];

  if (input.communityRank !== null && input.communityRank <= 3) {
    badges.push({
      id: "top_3",
      label: input.communityRank === 1 ? "Rank #1 Champion" : `Top ${input.communityRank} Podium`,
      description: `Currently ranked #${input.communityRank} on the community XP scoreboard.`,
      tone: "gold",
      icon: "trophy",
    });
  }

  if (input.streak.longestStreak >= 7) {
    badges.push({
      id: "streak_7",
      label: "7-Day Fire",
      description: `Solved problems for ${input.streak.longestStreak} consecutive days.`,
      tone: "amber",
      icon: "flame",
    });
  } else if (input.streak.longestStreak >= 3) {
    badges.push({
      id: "streak_3",
      label: "3-Day Streak",
      description: `Solved problems for ${input.streak.longestStreak} consecutive days.`,
      tone: "amber",
      icon: "flame",
    });
  }

  if (input.solves.length >= 100) {
    badges.push({
      id: "solves_100",
      label: "Century Club",
      description: `Solved ${input.solves.length} curriculum problems on Codeforces.`,
      tone: "teal",
      icon: "award",
    });
  } else if (input.solves.length >= 25) {
    badges.push({
      id: "solves_25",
      label: "25+ Solves",
      description: `Solved ${input.solves.length} curriculum problems on Codeforces.`,
      tone: "teal",
      icon: "target",
    });
  } else if (input.solves.length >= 1) {
    badges.push({
      id: "first_solve",
      label: "First AC",
      description: "Earned their first Accepted curriculum problem.",
      tone: "emerald",
      icon: "zap",
    });
  }

  if (input.completedSheets >= 1) {
    badges.push({
      id: "sheet_crusher",
      label:
        input.completedSheets === 1
          ? "Sheet Crusher"
          : `${input.completedSheets}× Sheet Crusher`,
      description: `Completed ${input.completedSheets} training ${
        input.completedSheets === 1 ? "sheet" : "sheets"
      } 100%.`,
      tone: "violet",
      icon: "award",
    });
  }

  if (input.attendedSessions >= 4) {
    badges.push({
      id: "iron_attendance",
      label: "Iron Attendance",
      description: `Attended ${input.attendedSessions} community training sessions.`,
      tone: "indigo",
      icon: "shield",
    });
  }

  if (input.puzzlesSolved >= 1) {
    badges.push({
      id: "puzzle_mind",
      label: input.puzzlesSolved >= 5 ? "Puzzle Master" : "Puzzle Mind",
      description: `Solved ${input.puzzlesSolved} Daily ${
        input.puzzlesSolved === 1 ? "Puzzle" : "Puzzles"
      }.`,
      tone: "sky",
      icon: "sparkles",
    });
  }

  const hasNightSolve = input.solves.some((s) => labClockParts(s.solvedAt).hour < 5);
  if (hasNightSolve) {
    badges.push({
      id: "night_owl",
      label: "Night Owl",
      description: "Solved a problem between midnight and 5:00 AM Cairo time.",
      tone: "slate",
      icon: "moon",
    });
  }

  if (input.isHandleVerified) {
    badges.push({
      id: "cf_verified",
      label: "CF Verified",
      description: "Verified Codeforces handle linked for automatic solve sync.",
      tone: "sky",
      icon: "check",
    });
  }

  return badges;
}

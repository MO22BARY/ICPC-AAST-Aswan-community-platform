// src/lib/xp-history.ts
// The XP ledger, told to a person. A ledger row holds one sentence with the keys the engine
// pays by inside it; this takes out the part somebody wants to read.
import type { XpType } from "@prisma/client";

export const XP_HISTORY_PAGE = 20;

export interface XpHistoryRow {
  id: string;
  amount: number;
  title: string;
  /** Which session, problem or rival; null for old rows that do not say. */
  detail: string | null;
  /** Who changed it by hand. Only staff who handle XP are told. */
  by: string | null;
  /** Paid during the camp for a sheet from before it: in the total, not on the camp's board. */
  totalOnly: boolean;
  at: string;
}

const TITLES: Record<XpType, string> = {
  ATTENDANCE_SESSION: "Attended a session",
  ATTENDANCE_BOOTCAMP: "Attended a bootcamp",
  SHEET_REGULAR: "Solved a sheet problem",
  SHEET_CHALLENGE: "Solved a challenge problem",
  SHEET_COMPLETION: "Finished a sheet",
  CONTEST_PARTICIPATION: "Took part in a contest",
  CONTEST_SOLVE: "Solved a contest problem",
  CONTEST_UPSOLVE: "Solved after a contest",
  CONTEST_FIRST_SOLVE: "First to solve in a contest",
  CONTEST_PODIUM_1: "First place in a contest",
  CONTEST_PODIUM_2: "Second place in a contest",
  CONTEST_PODIUM_3: "Third place in a contest",
  DAILY_PUZZLE: "Solved the daily puzzle",
  LEARNING_MATERIAL: "Answered a material question",
  HANDLE_VERIFIED: "Linked Codeforces",
  DUEL_WIN: "Won a duel",
  DUEL_PARTICIPATION: "Played a duel",
  MANUAL_ADJUSTMENT: "Adjusted by staff",
};

/** What a row that takes XP back is called, where "Attended a session" would be a lie. */
const REVERSED: Partial<Record<XpType, string>> = {
  ATTENDANCE_SESSION: "Attendance corrected",
  ATTENDANCE_BOOTCAMP: "Attendance corrected",
  SHEET_REGULAR: "Sheet problem unticked",
  SHEET_CHALLENGE: "Challenge problem unticked",
};

function detailOf(type: XpType, reason: string): string | null {
  switch (type) {
    case "ATTENDANCE_SESSION":
    case "ATTENDANCE_BOOTCAMP": {
      const session = reason.match(/attendance for (.+) \[/)?.[1];
      return session?.match(/\d{4}-\d{2}-\d{2}$/)?.[0] ?? session ?? null;
    }
    case "SHEET_REGULAR":
    case "SHEET_CHALLENGE": {
      const solved = reason.match(/Sheet Problem: \[([^\]]+)\] (.+) in "(.+)" \(/);
      if (solved) return `${solved[1]} ${solved[2]} · ${solved[3]}`;
      const ticked = reason.match(/Sheet Task: "(.+)" in "(.+)" \(/);
      return ticked ? `${ticked[1]} · ${ticked[2]}` : null;
    }
    case "SHEET_COMPLETION":
      return reason.match(/finished "(.+)" \(/)?.[1] ?? null;
    case "DAILY_PUZZLE":
      return reason.match(/Solved: "(.+)" for /)?.[1] ?? null;
    case "LEARNING_MATERIAL": {
      const week = reason.match(/(Week \d+) \((.+)\) Check-in/);
      return week ? `${week[1]} · ${week[2]}` : null;
    }
    case "HANDLE_VERIFIED":
    case "DUEL_WIN":
    case "DUEL_PARTICIPATION":
      return reason.match(/@[^\s]+/)?.[0] ?? null;
    case "MANUAL_ADJUSTMENT":
      return reason.match(/: "(.+)" \(/)?.[1] ?? null;
    default:
      return null;
  }
}

export function xpHistoryRow(
  row: { id: string; amount: number; type: XpType; reason: string; pastSeason: boolean; createdAt: Date },
  showStaff: boolean,
  campStart: Date | null
): XpHistoryRow {
  return {
    id: row.id,
    amount: row.amount,
    title: (row.amount < 0 && REVERSED[row.type]) || TITLES[row.type],
    detail: detailOf(row.type, row.reason),
    by:
      showStaff && row.type === "MANUAL_ADJUSTMENT"
        ? (row.reason.match(/^Manual adjustment by (.+?) for /)?.[1] ?? null)
        : null,
    totalOnly: row.pastSeason && campStart !== null && row.createdAt >= campStart,
    at: row.createdAt.toISOString(),
  };
}

// src/lib/master-plan-data.ts
// Shapes the pages and the services share.

/** One trainee as the standings and the staff rosters show him. */
export interface TraineeMasterRecord {
  id: string;
  username: string;
  name: string;
  /** The trainee's own uploaded photo, shown on the standings and profiles. */
  image: string | null;
  /** His squad's name, or "Unassigned". */
  group: string;
  /** Read out of the squad's name; null when it carries no marker. */
  level: number | null;
  /** Empty when no Codeforces account is linked. */
  cfHandle: string;
  cfAvatar: string;
  cfRating: number | null;
  /** The community-role colour key, when the account holds one. */
  titleColor: string | null;
  totalXp: number;
}

export const PUZZLE_CATEGORY_LABELS = {
  BUG_HUNT: "Bug Hunt (رصد أخطاء الكود)",
  TIME_COMPLEXITY: "Time Complexity (حساب التعقيد)",
  CODE_TRACING: "Code Tracing (تتبع المخرجات)",
  ALGORITHM_RIDDLE: "Algorithm Riddle (فوازير خوارزمية)",
} as const;

export interface MasterDailyPuzzle {
  id: string;
  date: string;
  title: string;
  category: keyof typeof PUZZLE_CATEGORY_LABELS;
  question: string;
  codeSnippet?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  xpReward: number;
  solvedByMe?: boolean;
  /** A wrong answer was given, so a solve pays `xpNow` and not the whole `xpReward`. */
  missedByMe?: boolean;
  xpNow?: number;
}

// src/lib/master-plan-data.ts
// ICPC AAST Aswan Scoreboard Final Master Plan Data & Rules

export interface TrainingGroup {
  id: string;
  name: string;        // e.g. "Level 1 (Intermediate)"
  room: string;        // e.g. "Room 101 (Lab A)"
  instructor: string;  // e.g. "Eng. Ahmed Maher"
  schedule?: string;   // e.g. "Sunday & Tuesday 4:00 PM"
  description?: string;
  capacity?: number;
  level?: number;
}

export interface TraineeMasterRecord {
  id: string;
  username: string;
  name: string;
  email: string;
  /** The trainee's own uploaded photo, shown on the standings and profiles. */
  image: string | null;
  role: string; // whatever Role the account holds — staff roles must not break this type
  squad?: string; // Optional/legacy
  group: string; // Intermediate (Level 1), Advanced (Level 2)
  room?: string; // Room 101 (Lab A), Room 102 (Lab B), Room 201 (Lab C)
  level: number | null; // derived from the squad name; null when it carries no marker
  cfHandle: string;
  cfAvatar: string;
  cfRating: number | null;
  cfRank: string;
  /** The community-role colour key, when the account holds one. */
  titleColor?: string | null;
  isVerified: boolean;
  verificationCode?: string;
  
  // XP Breakdown
  attendanceXp: number; // +30 session, +50 bootcamp
  sheetsXp: number;     // +10 regular, +20 challenge, +50 completion
  contestsXp: number;   // +40 participation, +15 solve, +10 upsolve, +5 first solve, +podiums
  dailyPuzzleXp: number;// +15 per puzzle
  learningHubXp: number;// +15 per material check-in
  totalXp: number;
  
  // Solved counters
  sessionsAttended: number;
  sheetsCompleted: number;
  contestsJoined: number;
  puzzlesSolved: number;
  materialsChecked: number;
}

export interface MasterPlanSession {
  id: string;
  title: string;
  date: string;
  group: string; // Group 1, Group 2, Group 3
  room?: string; // Room 101 (Lab A), Lab 3 (Building B), Room 204 (ICPC Center)
  level: number;
  instructor: string;
  description: string;
  isBootcamp?: boolean;
  attendees: {
    traineeId: string;
    present: boolean;
    markedAt: string;
  }[];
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
}

export interface MasterMaterialWeek {
  id: string;
  group: string; // Cohort label stored on the row, e.g. "Intermediate (Level 1)"
  level: number; // 1 or 2
  week: number;
  topic: string;
  description: string;
  slidesUrl: string;
  recordUrl: string;
  tips: {
    title: string;
    codeSnippet?: string;
    notes: string;
  }[];
  mcqQuestion: string;
  mcqOptions: string[];
  mcqAnswer: string;
  xpReward: number;
  solvedByMe?: boolean;
}

export interface MasterXpTransaction {
  id: string;
  traineeId: string;
  traineeName: string;
  traineeHandle: string;
  amount: number;
  type:
    | "ATTENDANCE_SESSION"
    | "ATTENDANCE_BOOTCAMP"
    | "SHEET_REGULAR"
    | "SHEET_CHALLENGE"
    | "SHEET_COMPLETION"
    | "CONTEST_PARTICIPATION"
    | "CONTEST_SOLVE"
    | "CONTEST_UPSOLVE"
    | "CONTEST_FIRST_SOLVE"
    | "CONTEST_PODIUM_1"
    | "CONTEST_PODIUM_2"
    | "CONTEST_PODIUM_3"
    | "DAILY_PUZZLE"
    | "LEARNING_MATERIAL"
    | "HANDLE_VERIFIED"
    | "MANUAL_ADJUSTMENT";
  reason: string;
  createdAt: string;
}

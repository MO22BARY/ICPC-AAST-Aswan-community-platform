// src/lib/master-plan-data.ts
// ICPC AAST Aswan Scoreboard Final Master Plan Data & Rules

export interface TrainingGroup {
  id: string;
  name: string;        // e.g. "Group 1 (Beginners)"
  room: string;        // e.g. "Room 101 (Lab A)"
  instructor: string;  // e.g. "Eng. Ahmed Maher"
  schedule?: string;   // e.g. "Sunday & Tuesday 4:00 PM"
  description?: string;
  capacity?: number;
  level?: number;
}

export interface TraineeMasterRecord {
  id: string;
  name: string;
  email: string;
  role: "TRAINEE" | "ADMIN";
  squad?: string; // Optional/legacy
  group: string; // Beginners (Level 0), Level 0.5 (Accelerated), Intermediate (Level 1)
  room?: string; // Room 101 (Lab A), Room 102 (Lab B), Room 201 (Lab C)
  level: number; // 0, 0.5, 1
  cfHandle: string;
  cfAvatar: string;
  cfRating: number;
  cfRank: string;
  isVerified: boolean;
  verificationCode?: string;
  
  // XP Breakdown
  attendanceXp: number; // +30 session, +50 bootcamp, +5 active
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
  attendees: {
    traineeId: string;
    present: boolean;
    activeInSession: boolean;
    markedAt: string;
  }[];
}

export interface MasterDailyPuzzle {
  id: string;
  date: string;
  title: string;
  category: "BUG_HUNT" | "TIME_COMPLEXITY" | "CODE_TRACING" | "ALGORITHM_RIDDLE";
  question: string;
  codeSnippet?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  xpReward: number;
}

export interface MasterMaterialWeek {
  id: string;
  group: string; // Group 1, Group 2, Group 3
  level: number; // 0, 1, 2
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
    | "ATTENDANCE_ACTIVE"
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

// Initial Training Groups & Room Separation (ICPC Training Labs)
export const INITIAL_TRAINING_GROUPS: TrainingGroup[] = [
  {
    id: "grp_beginner",
    name: "Beginners (Level 0)",
    room: "Room 101 (Lab A)",
    instructor: "Eng. Ahmed Maher",
    schedule: "Sunday & Tuesday 4:00 PM",
    description: "C++ Syntax, Fast I/O, Basic Math & Problem Solving Fundamentals",
    capacity: 30,
    level: 0,
  },
  {
    id: "grp_level_0_5",
    name: "Level 0.5 (Accelerated)",
    room: "Room 102 (Lab B)",
    instructor: "Eng. Omar Taha & Amr Aswan",
    schedule: "Monday & Wednesday 4:00 PM",
    description: "STL Vectors & Sets, Frequency Arrays, Number Theory & Two Pointers Intro",
    capacity: 25,
    level: 0.5,
  },
  {
    id: "grp_intermediate",
    name: "Intermediate (Level 1)",
    room: "Room 201 (Lab C)",
    instructor: "Eng. Sarah Nabil & Ziad El-Sayed",
    schedule: "Monday & Thursday 6:00 PM",
    description: "Binary Search, Sliding Window, Prefix Sums, Graphs & Intro to DP",
    capacity: 20,
    level: 1,
  },
];

// Initial Sample Trainees with balanced realistic XP points
export const INITIAL_MASTER_TRAINEES: TraineeMasterRecord[] = [
  {
    id: "usr_1",
    name: "Ziad El-Sayed",
    email: "ziad@aastmt.edu",
    role: "TRAINEE",
    group: "Intermediate (Level 1)",
    room: "Room 201 (Lab C)",
    level: 1,
    cfHandle: "ziad_mentor",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=ziad",
    cfRating: 2240,
    cfRank: "Master",
    isVerified: true,
    attendanceXp: 180,
    sheetsXp: 260,
    contestsXp: 340,
    dailyPuzzleXp: 90,
    learningHubXp: 60,
    totalXp: 930,
    sessionsAttended: 6,
    sheetsCompleted: 3,
    contestsJoined: 5,
    puzzlesSolved: 6,
    materialsChecked: 4,
  },
  {
    id: "usr_2",
    name: "Nour Hassan",
    email: "nour@aastmt.edu",
    role: "TRAINEE",
    group: "Intermediate (Level 1)",
    room: "Room 201 (Lab C)",
    level: 1,
    cfHandle: "nour_hassan",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=nour",
    cfRating: 2150,
    cfRank: "Candidate Master",
    isVerified: true,
    attendanceXp: 180,
    sheetsXp: 230,
    contestsXp: 310,
    dailyPuzzleXp: 75,
    learningHubXp: 60,
    totalXp: 855,
    sessionsAttended: 6,
    sheetsCompleted: 3,
    contestsJoined: 5,
    puzzlesSolved: 5,
    materialsChecked: 4,
  },
  {
    id: "usr_3",
    name: "Amr Aswan",
    email: "amr@aastmt.edu",
    role: "TRAINEE",
    group: "Intermediate (Level 1)",
    room: "Room 201 (Lab C)",
    level: 1,
    cfHandle: "amr_aswan",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=amr",
    cfRating: 1980,
    cfRank: "Candidate Master",
    isVerified: true,
    attendanceXp: 150,
    sheetsXp: 210,
    contestsXp: 265,
    dailyPuzzleXp: 75,
    learningHubXp: 45,
    totalXp: 745,
    sessionsAttended: 5,
    sheetsCompleted: 2,
    contestsJoined: 4,
    puzzlesSolved: 5,
    materialsChecked: 3,
  },
  {
    id: "usr_4",
    name: "Kareem Mahmoud",
    email: "kareem@aastmt.edu",
    role: "TRAINEE",
    group: "Intermediate (Level 1)",
    room: "Room 201 (Lab C)",
    level: 1,
    cfHandle: "kareem_code",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=kareem",
    cfRating: 1840,
    cfRank: "Expert",
    isVerified: true,
    attendanceXp: 150,
    sheetsXp: 190,
    contestsXp: 220,
    dailyPuzzleXp: 60,
    learningHubXp: 45,
    totalXp: 665,
    sessionsAttended: 5,
    sheetsCompleted: 2,
    contestsJoined: 4,
    puzzlesSolved: 4,
    materialsChecked: 3,
  },
  {
    id: "usr_5",
    name: "Tariq Ibrahim",
    email: "tariq@aastmt.edu",
    role: "TRAINEE",
    group: "Level 0.5 (Accelerated)",
    room: "Room 102 (Lab B)",
    level: 0.5,
    cfHandle: "tariq_algo",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=tariq",
    cfRating: 1670,
    cfRank: "Expert",
    isVerified: true,
    attendanceXp: 120,
    sheetsXp: 160,
    contestsXp: 185,
    dailyPuzzleXp: 45,
    learningHubXp: 45,
    totalXp: 555,
    sessionsAttended: 4,
    sheetsCompleted: 2,
    contestsJoined: 3,
    puzzlesSolved: 3,
    materialsChecked: 3,
  },
  {
    id: "usr_6",
    name: "Sara Adel",
    email: "sara@aastmt.edu",
    role: "TRAINEE",
    group: "Level 0.5 (Accelerated)",
    room: "Room 102 (Lab B)",
    level: 0.5,
    cfHandle: "sara_egypt",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=sara",
    cfRating: 1540,
    cfRank: "Specialist",
    isVerified: true,
    attendanceXp: 150,
    sheetsXp: 140,
    contestsXp: 155,
    dailyPuzzleXp: 45,
    learningHubXp: 30,
    totalXp: 520,
    sessionsAttended: 5,
    sheetsCompleted: 1,
    contestsJoined: 3,
    puzzlesSolved: 3,
    materialsChecked: 2,
  },
  {
    id: "usr_7",
    name: "Mohamed Ali",
    email: "mohamed@aastmt.edu",
    role: "TRAINEE",
    group: "Level 0.5 (Accelerated)",
    room: "Room 102 (Lab B)",
    level: 0.5,
    cfHandle: "mohamed_dev",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=mohamed",
    cfRating: 1460,
    cfRank: "Specialist",
    isVerified: false,
    attendanceXp: 90,
    sheetsXp: 130,
    contestsXp: 120,
    dailyPuzzleXp: 30,
    learningHubXp: 30,
    totalXp: 400,
    sessionsAttended: 3,
    sheetsCompleted: 1,
    contestsJoined: 2,
    puzzlesSolved: 2,
    materialsChecked: 2,
  },
  {
    id: "usr_8",
    name: "Omar Youssef",
    email: "omar@aastmt.edu",
    role: "TRAINEE",
    group: "Beginners (Level 0)",
    room: "Room 101 (Lab A)",
    level: 0,
    cfHandle: "omar_nile",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=omar",
    cfRating: 1380,
    cfRank: "Pupil",
    isVerified: true,
    attendanceXp: 120,
    sheetsXp: 90,
    contestsXp: 85,
    dailyPuzzleXp: 30,
    learningHubXp: 30,
    totalXp: 355,
    sessionsAttended: 4,
    sheetsCompleted: 1,
    contestsJoined: 2,
    puzzlesSolved: 2,
    materialsChecked: 2,
  },
  {
    id: "usr_9",
    name: "Salma Khaled",
    email: "salma@aastmt.edu",
    role: "TRAINEE",
    group: "Beginners (Level 0)",
    room: "Room 101 (Lab A)",
    level: 0,
    cfHandle: "salma_cf",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=salma",
    cfRating: 1290,
    cfRank: "Pupil",
    isVerified: false,
    attendanceXp: 90,
    sheetsXp: 70,
    contestsXp: 65,
    dailyPuzzleXp: 15,
    learningHubXp: 15,
    totalXp: 255,
    sessionsAttended: 3,
    sheetsCompleted: 0,
    contestsJoined: 1,
    puzzlesSolved: 1,
    materialsChecked: 1,
  },
  {
    id: "usr_10",
    name: "Ahmed Mostafa",
    email: "ahmed@aastmt.edu",
    role: "TRAINEE",
    group: "Beginners (Level 0)",
    room: "Room 101 (Lab A)",
    level: 0,
    cfHandle: "ahmed_beginner",
    cfAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=ahmed",
    cfRating: 1140,
    cfRank: "Newbie",
    isVerified: false,
    attendanceXp: 60,
    sheetsXp: 40,
    contestsXp: 40,
    dailyPuzzleXp: 15,
    learningHubXp: 15,
    totalXp: 170,
    sessionsAttended: 2,
    sheetsCompleted: 0,
    contestsJoined: 1,
    puzzlesSolved: 1,
    materialsChecked: 1,
  },
];

// Initial Community Sessions for Instructor Attendance
export const INITIAL_MASTER_SESSIONS: MasterPlanSession[] = [
  {
    id: "sess_1",
    title: "Session #1: Two Pointers, Sliding Window & Binary Search",
    date: "2026-10-02T16:00:00Z",
    group: "Intermediate (Level 1)",
    room: "Room 201 (Lab C)",
    level: 1,
    instructor: "Eng. Sarah Nabil & Ziad El-Sayed",
    description: "In-depth problem-solving session covering two pointers on sorted arrays and variable window sizes.",
    attendees: [
      { traineeId: "usr_1", present: true, activeInSession: true, markedAt: "2026-10-02T16:10:00Z" },
      { traineeId: "usr_2", present: true, activeInSession: false, markedAt: "2026-10-02T16:10:00Z" },
      { traineeId: "usr_3", present: true, activeInSession: true, markedAt: "2026-10-02T16:10:00Z" },
      { traineeId: "usr_4", present: true, activeInSession: false, markedAt: "2026-10-02T16:10:00Z" },
      { traineeId: "usr_5", present: true, activeInSession: false, markedAt: "2026-10-02T16:10:00Z" },
      { traineeId: "usr_6", present: true, activeInSession: true, markedAt: "2026-10-02T16:10:00Z" },
      { traineeId: "usr_7", present: false, activeInSession: false, markedAt: "2026-10-02T16:10:00Z" },
      { traineeId: "usr_8", present: true, activeInSession: false, markedAt: "2026-10-02T16:10:00Z" },
      { traineeId: "usr_9", present: false, activeInSession: false, markedAt: "2026-10-02T16:10:00Z" },
      { traineeId: "usr_10", present: true, activeInSession: false, markedAt: "2026-10-02T16:10:00Z" },
    ],
  },
  {
    id: "sess_2",
    title: "Session #2: STL Containers, Frequency & Math",
    date: "2026-09-25T16:00:00Z",
    group: "Level 0.5 (Accelerated)",
    room: "Room 102 (Lab B)",
    level: 0.5,
    instructor: "Eng. Omar Taha & Amr Aswan",
    description: "Fast I/O, STL Sets & Maps, Frequency Precomputations, and Modular Arithmetic.",
    attendees: [
      { traineeId: "usr_5", present: true, activeInSession: true, markedAt: "2026-09-25T16:05:00Z" },
      { traineeId: "usr_6", present: true, activeInSession: true, markedAt: "2026-09-25T16:05:00Z" },
      { traineeId: "usr_7", present: true, activeInSession: false, markedAt: "2026-09-25T16:05:00Z" },
    ],
  },
  {
    id: "sess_3",
    title: "Session #3: C++ Fundamentals & Fast I/O",
    date: "2026-10-01T15:00:00Z",
    group: "Beginners (Level 0)",
    room: "Room 101 (Lab A)",
    level: 0,
    instructor: "Eng. Ahmed Maher",
    description: "Hands-on coding session in Lab A covering standard syntax, loops, vectors, and basic complexity.",
    attendees: [
      { traineeId: "usr_8", present: true, activeInSession: true, markedAt: "2026-10-01T15:05:00Z" },
      { traineeId: "usr_9", present: true, activeInSession: false, markedAt: "2026-10-01T15:05:00Z" },
      { traineeId: "usr_10", present: true, activeInSession: false, markedAt: "2026-10-01T15:05:00Z" },
    ],
  },
];

// Initial Daily Puzzles (لغز اليوم)
export const INITIAL_MASTER_PUZZLES: MasterDailyPuzzle[] = [
  {
    id: "puz_today",
    date: "2026-10-03",
    title: "Bug Hunt: Integer Overflow in Binary Search",
    category: "BUG_HUNT",
    question: "Identify the critical bug in this binary search implementation that causes a Time Limit Exceeded or infinite loop with large arrays:",
    codeSnippet: `int low = 0, high = 2e9;\nwhile (low <= high) {\n    int mid = (low + high) / 2; // <--- LOOK HERE\n    if (check(mid)) {\n        ans = mid;\n        high = mid - 1;\n    } else {\n        low = mid + 1;\n    }\n}`,
    options: [
      "(low + high) overflows a 32-bit signed integer when low + high > 2^31 - 1, resulting in a negative mid",
      "The loop condition must be low < high instead of low <= high",
      "high should be mid instead of mid - 1",
      "check(mid) must take a double pointer",
    ],
    correctAnswer: "(low + high) overflows a 32-bit signed integer when low + high > 2^31 - 1, resulting in a negative mid",
    explanation: "When low and high are around 2e9, their sum is 4e9 which exceeds INT_MAX (2,147,483,647). This overflows to negative values. The correct idiom is: int mid = low + (high - low) / 2;",
    xpReward: 15,
  },
  {
    id: "puz_yesterday",
    date: "2026-10-02",
    title: "Time Complexity: Nested Geometric Loop",
    category: "TIME_COMPLEXITY",
    question: "What is the exact asymptotic time complexity of the following code snippet with respect to N?",
    codeSnippet: `long long sum = 0;\nfor (int i = 1; i <= n; i++) {\n    for (int j = i; j <= n; j += i) {\n        sum += j;\n    }\n}`,
    options: [
      "O(N log N)",
      "O(N^2)",
      "O(N sqrt(N))",
      "O(N)",
    ],
    correctAnswer: "O(N log N)",
    explanation: "The inner loop runs n/i times. The total operations are n/1 + n/2 + n/3 + ... + n/n = n * (1 + 1/2 + 1/3 + ... + 1/n) = n * H_n = O(N log N) by the harmonic series.",
    xpReward: 15,
  },
  {
    id: "puz_trace",
    date: "2026-10-01",
    title: "Code Tracing: Bitwise Trick",
    category: "CODE_TRACING",
    question: "What is the return value of mystery(12)?",
    codeSnippet: `int mystery(int x) {\n    return x & (x - 1);\n}`,
    options: [
      "8",
      "4",
      "0",
      "11",
    ],
    correctAnswer: "8",
    explanation: "x & (x - 1) clears the lowest set bit. 12 in binary is 1100. (12 - 1) = 11 (1011 in binary). 1100 & 1011 = 1000 in binary, which equals 8.",
    xpReward: 15,
  },
  {
    id: "puz_riddle",
    date: "2026-09-30",
    title: "Algorithm Riddle: Graph Bridges",
    category: "ALGORITHM_RIDDLE",
    question: "In a connected undirected graph G with V vertices and E edges, which condition guarantees that an edge (u, v) is a bridge (cut-edge)?",
    options: [
      "(u, v) does not lie on any simple cycle in G",
      "Degree of u is equal to 1",
      "Degree of v is an odd number",
      "The shortest path between any two vertices passes through (u, v)",
    ],
    correctAnswer: "(u, v) does not lie on any simple cycle in G",
    explanation: "An edge is a bridge if and only if removing it increases the number of connected components. This occurs precisely when the edge does not belong to any simple cycle in the graph.",
    xpReward: 15,
  },
];

// Initial Learning Hub Weeks (قسم المادة العلمية)
export const INITIAL_MASTER_MATERIALS: MasterMaterialWeek[] = [
  // LEVEL 0 (Beginners)
  {
    id: "mat_l0_w1",
    group: "Beginners (Level 0)",
    level: 0,
    week: 1,
    topic: "C++ Basics, Fast I/O & Complexity",
    description: "Input/output optimization, time limit considerations, basic data types, and standard library tricks.",
    slidesUrl: "https://docs.google.com/presentation/d/e/2PACX-1vT1-aast-aswan-l0-w1/pub",
    recordUrl: "https://www.youtube.com/watch?v=example_l0_w1",
    tips: [
      {
        title: "Fast I/O in competitive programming",
        codeSnippet: "ios_base::sync_with_stdio(false);\ncin.tie(NULL);\n// Use '\\n' instead of endl to avoid frequent flushes!",
        notes: "endl flushes the output buffer every single time, leading to unexpected TLE in testcases with 10^5 outputs.",
      },
      {
        title: "Rule of thumb for 1.0s time limit",
        notes: "A modern judge executes roughly 10^8 operations per second. An O(N^2) solution will TLE if N > 5,000.",
      },
    ],
    mcqQuestion: "Why should you use '\\n' instead of std::endl in competitive programming when printing many lines?",
    mcqOptions: [
      "std::endl forces a flush of the stream buffer which significantly slows down I/O operations",
      "std::endl is deprecated in C++20",
      "'\\n' automatically calculates length in O(1) whereas endl takes O(N)",
      "'\\n' consumes less memory in heap allocations",
    ],
    mcqAnswer: "std::endl forces a flush of the stream buffer which significantly slows down I/O operations",
    xpReward: 15,
  },
  {
    id: "mat_l0_w2",
    group: "Beginners (Level 0)",
    level: 0,
    week: 2,
    topic: "Conditionals, Loops & Vector Basics",
    description: "Iterating through arrays, vector push_back, size, sorting, and simulation problems.",
    slidesUrl: "https://docs.google.com/presentation/d/e/2PACX-1vT2-aast-aswan-l0-w2/pub",
    recordUrl: "https://www.youtube.com/watch?v=example_l0_w2",
    tips: [
      {
        title: "Vector initialization and size",
        codeSnippet: "vector<int> v(n, 0); // O(N) allocation\nsort(v.begin(), v.end()); // O(N log N)",
        notes: "Pre-sizing vectors avoids repeated reallocations when N is known beforehand.",
      },
    ],
    mcqQuestion: "What is the average time complexity of std::sort in C++ for N elements?",
    mcqOptions: [
      "O(N log N)",
      "O(N^2)",
      "O(N)",
      "O(log N)",
    ],
    mcqAnswer: "O(N log N)",
    xpReward: 15,
  },

  // LEVEL 0.5 (Accelerated / Between Beginner & Intermediate)
  {
    id: "mat_l05_w1",
    group: "Level 0.5 (Accelerated)",
    level: 0.5,
    week: 1,
    topic: "STL Sets, Maps & Frequency Arrays",
    description: "Unique elements lookup, key-value hashing, frequency counting, and two pointers basics.",
    slidesUrl: "https://docs.google.com/presentation/d/e/2PACX-1vT3-aast-aswan-l05-w1/pub",
    recordUrl: "https://www.youtube.com/watch?v=example_l05_w1",
    tips: [
      {
        title: "std::set vs std::unordered_set",
        notes: "std::set is ordered and balanced red-black tree (O(log N)). std::unordered_set is hash-table (O(1) average, O(N) worst-case with anti-hash testcases).",
      },
      {
        title: "1-Based Indexing for Prefix Sums",
        codeSnippet: "vector<long long> pref(n + 1, 0);\nfor (int i = 1; i <= n; i++) pref[i] = pref[i - 1] + a[i];\nlong long sum = pref[R] - pref[L - 1];",
        notes: "Using 1-based indexing eliminates boundary if-checks when L = 0.",
      },
    ],
    mcqQuestion: "Given an array of size N, what is the time complexity to answer Q range-sum queries using a prefix sum array?",
    mcqOptions: [
      "O(N) preprocessing and O(1) per query -> total O(N + Q)",
      "O(Q log N) using binary search",
      "O(N * Q) without preprocessing",
      "O(N log N) using sorting",
    ],
    mcqAnswer: "O(N) preprocessing and O(1) per query -> total O(N + Q)",
    xpReward: 15,
  },
  {
    id: "mat_l05_w2",
    group: "Level 0.5 (Accelerated)",
    level: 0.5,
    week: 2,
    topic: "Number Theory, Modular Arithmetic & Sieve",
    description: "Sieve of Eratosthenes, prime factorization in O(sqrt(N)), gcd/lcm properties, and modular arithmetic.",
    slidesUrl: "https://docs.google.com/presentation/d/e/2PACX-1vT4-aast-aswan-l05-w2/pub",
    recordUrl: "https://www.youtube.com/watch?v=example_l05_w2",
    tips: [
      {
        title: "Modular Multiplication Overflow",
        codeSnippet: "long long res = (1LL * a * b) % MOD;",
        notes: "Always cast one operand to 1LL or long long before multiplying 32-bit integers modulo 10^9 + 7 to avoid 32-bit overflow!",
      },
    ],
    mcqQuestion: "What is the time complexity of the standard Sieve of Eratosthenes up to N?",
    mcqOptions: [
      "O(N log log N)",
      "O(N log N)",
      "O(N sqrt(N))",
      "O(N)",
    ],
    mcqAnswer: "O(N log log N)",
    xpReward: 15,
  },

  // LEVEL 1 (Intermediate)
  {
    id: "mat_l1_w1",
    group: "Intermediate (Level 1)",
    level: 1,
    week: 1,
    topic: "Binary Search on Answer & Monotonicity",
    description: "Applying binary search beyond sorted arrays — searching on monotonic predicate functions.",
    slidesUrl: "https://docs.google.com/presentation/d/e/2PACX-1vT5-aast-aswan-l1-w1/pub",
    recordUrl: "https://www.youtube.com/watch?v=example_l1_w1",
    tips: [
      {
        title: "Identifying Binary Search on Answer",
        notes: "If the problem asks 'find the minimum X such that condition C(X) holds' and C(X) is monotonic (TTTTFFFF or FFFFTTTT), binary search applies!",
      },
    ],
    mcqQuestion: "What mathematical property MUST a decision function check(x) satisfy to allow binary searching for the answer?",
    mcqOptions: [
      "Monotonicity: if check(x) is true, then check(y) is true for all y >= x (or y <= x)",
      "Linearity: check(x + y) = check(x) + check(y)",
      "Convexity: check''(x) >= 0 everywhere",
      "Bijectivity: each input maps to a distinct boolean output",
    ],
    mcqAnswer: "Monotonicity: if check(x) is true, then check(y) is true for all y >= x (or y <= x)",
    xpReward: 15,
  },
  {
    id: "mat_l1_w2",
    group: "Intermediate (Level 1)",
    level: 1,
    week: 2,
    topic: "Dynamic Programming: Knapsack & Grid Transitions",
    description: "State definition, optimal substructure, transitions, memoization vs tabulation, and space optimization.",
    slidesUrl: "https://docs.google.com/presentation/d/e/2PACX-1vT6-aast-aswan-l1-w2/pub",
    recordUrl: "https://www.youtube.com/watch?v=example_l1_w2",
    tips: [
      {
        title: "0/1 Knapsack 1D Space Optimization",
        codeSnippet: "vector<int> dp(W + 1, 0);\nfor (int i = 0; i < n; i++) {\n    for (int w = W; w >= weight[i]; w--) { // Reverse loop!\n        dp[w] = max(dp[w], dp[w - weight[i]] + value[i]);\n    }\n}",
        notes: "Looping backward prevents using the same item multiple times in the same step.",
      },
    ],
    mcqQuestion: "Why must the inner loop in 1D 0/1 Knapsack iterate backwards from W down to weight[i]?",
    mcqOptions: [
      "To prevent using the current item i more than once (ensuring dp[w - weight[i]] comes from the previous item)",
      "Because forward iteration causes integer overflow",
      "To optimize CPU cache line eviction",
      "Because C++ arrays are 0-indexed",
    ],
    mcqAnswer: "To prevent using the current item i more than once (ensuring dp[w - weight[i]] comes from the previous item)",
    xpReward: 15,
  },
];

// Initial Audit Trail XP Transactions
export const INITIAL_MASTER_TRANSACTIONS: MasterXpTransaction[] = [
  {
    id: "tx_1",
    traineeId: "usr_1",
    traineeName: "Ziad El-Sayed",
    traineeHandle: "ziad_mentor",
    amount: 100,
    type: "CONTEST_PODIUM_1",
    reason: "1st Place Podium in ICPC AAST Round #14",
    createdAt: "2026-10-02T19:30:00Z",
  },
  {
    id: "tx_2",
    traineeId: "usr_2",
    traineeName: "Nour Hassan",
    traineeHandle: "nour_hassan",
    amount: 75,
    type: "CONTEST_PODIUM_2",
    reason: "2nd Place Podium in ICPC AAST Round #14",
    createdAt: "2026-10-02T19:30:00Z",
  },
  {
    id: "tx_3",
    traineeId: "usr_3",
    traineeName: "Amr Aswan",
    traineeHandle: "amr_aswan",
    amount: 50,
    type: "CONTEST_PODIUM_3",
    reason: "3rd Place Podium in ICPC AAST Round #14",
    createdAt: "2026-10-02T19:30:00Z",
  },
  {
    id: "tx_4",
    traineeId: "usr_6",
    traineeName: "Sara Adel",
    traineeHandle: "sara_egypt",
    amount: 35,
    type: "ATTENDANCE_SESSION",
    reason: "Attendance (+30) & Active Contribution (+5) in Session #1",
    createdAt: "2026-10-02T16:15:00Z",
  },
  {
    id: "tx_5",
    traineeId: "usr_1",
    traineeName: "Ziad El-Sayed",
    traineeHandle: "ziad_mentor",
    amount: 15,
    type: "DAILY_PUZZLE",
    reason: "Correctly solved Daily Puzzle: Bug Hunt: Integer Overflow",
    createdAt: "2026-10-03T02:15:00Z",
  },
  {
    id: "tx_6",
    traineeId: "usr_4",
    traineeName: "Kareem Mahmoud",
    traineeHandle: "kareem_code",
    amount: 50,
    type: "SHEET_COMPLETION",
    reason: "Completed full sheet: Two Pointers & Binary Search",
    createdAt: "2026-10-01T21:40:00Z",
  },
  {
    id: "tx_7",
    traineeId: "usr_8",
    traineeName: "Omar Youssef",
    traineeHandle: "omar_nile",
    amount: 20,
    type: "HANDLE_VERIFIED",
    reason: "Successfully verified Codeforces Handle via social settings",
    createdAt: "2026-09-29T14:10:00Z",
  },
];

export const getRoomForGroup = (groupName: string) => {
  if (groupName.includes("Beginner") || groupName.includes("Level 0")) return "Room 101 (Lab A)";
  if (groupName.includes("0.5") || groupName.includes("Accelerated")) return "Room 102 (Lab B)";
  if (groupName.includes("Intermediate") || groupName.includes("Level 1")) return "Room 201 (Lab C)";
  return "ICPC Training Lab";
};

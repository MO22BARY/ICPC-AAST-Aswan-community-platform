// src/lib/codeforces-data.ts
// Authentic Codeforces competitive programming data for ICPC AAST Aswan

export interface CFProblemItem {
  id: string;
  contestId: number;
  index: string;
  name: string;
  rating: number;
  tags: string[];
  solvedCount: number;
  timeLimit: string;
  memoryLimit: string;
  statement: string;
  inputSpec: string;
  outputSpec: string;
  sampleInput: string;
  sampleOutput: string;
}

export interface CFContestItem {
  id: number;
  name: string;
  writers: string[];
  startTime: string; // ISO string
  durationMinutes: number;
  type: "CF" | "ICPC" | "IOI";
  division: "Div. 1" | "Div. 2" | "Div. 3" | "Div. 4" | "Educational";
  registeredCount: number;
  status: "BEFORE" | "CODING" | "FINISHED";
}

export interface CFBlogPost {
  id: string;
  title: string;
  author: string;
  authorRating: number;
  date: string;
  preview: string;
  content: string;
  tags: string[];
  votes: number;
  commentsCount: number;
  isPinned?: boolean;
}

export interface CFTopUser {
  rank: number;
  handle: string;
  rating: number;
  maxRating: number;
  solved: number;
  squad: string;
  avatar: string;
}

export interface CFRecentAction {
  id: string;
  type: "SUBMISSION" | "BLOG" | "COMMENT";
  user: string;
  userRating: number;
  target: string;
  targetUrl?: string;
  timeAgo: string;
  verdict?: "Accepted" | "Wrong answer on test 3" | "Time limit exceeded" | "Runtime error";
}

export function getRankTier(rating: number | null | undefined): {
  title: string;
  colorHex: string;
  bgHex: string;
  textClass: string;
  isLegendary?: boolean;
} {
  if (rating == null || rating === 0) {
    return { title: "Unrated", colorHex: "#71717a", bgHex: "#f4f4f5", textClass: "text-zinc-500" };
  }
  if (rating < 1200) {
    return { title: "Newbie", colorHex: "#808080", bgHex: "#f3f4f6", textClass: "text-gray-500" };
  }
  if (rating < 1400) {
    return { title: "Pupil", colorHex: "#008000", bgHex: "#ecfdf5", textClass: "text-green-600 dark:text-green-500" };
  }
  if (rating < 1600) {
    return { title: "Specialist", colorHex: "#03a89e", bgHex: "#f0fdfa", textClass: "text-teal-600 dark:text-teal-400" };
  }
  if (rating < 1900) {
    return { title: "Expert", colorHex: "#0000ff", bgHex: "#eff6ff", textClass: "text-blue-600 dark:text-blue-400" };
  }
  if (rating < 2100) {
    return { title: "Candidate Master", colorHex: "#aa00aa", bgHex: "#faf5ff", textClass: "text-purple-600 dark:text-purple-400" };
  }
  if (rating < 2300) {
    return { title: "Master", colorHex: "#ff8c00", bgHex: "#fff7ed", textClass: "text-amber-600 dark:text-amber-500" };
  }
  if (rating < 2400) {
    return { title: "International Master", colorHex: "#ff8c00", bgHex: "#fff7ed", textClass: "text-amber-600 dark:text-amber-500" };
  }
  if (rating < 2600) {
    return { title: "Grandmaster", colorHex: "#ff0000", bgHex: "#fef2f2", textClass: "text-red-600 dark:text-red-500" };
  }
  if (rating < 3000) {
    return { title: "International Grandmaster", colorHex: "#ff0000", bgHex: "#fef2f2", textClass: "text-red-600 dark:text-red-500" };
  }
  return {
    title: "Legendary Grandmaster",
    colorHex: "#ff0000",
    bgHex: "#fef2f2",
    textClass: "text-red-600",
    isLegendary: true,
  };
}

export const SAMPLE_PROBLEMS: CFProblemItem[] = [
  {
    id: "1850A",
    contestId: 1850,
    index: "A",
    name: "To My Critics",
    rating: 800,
    tags: ["implementation", "math"],
    solvedCount: 48920,
    timeLimit: "1.0s",
    memoryLimit: "256MB",
    statement:
      "Suneet has three digits a, b, and c. Determine if there is any pair of digits that sums to 10 or greater. Output YES if such a pair exists, and NO otherwise.",
    inputSpec:
      "The first line contains an integer t (1 ≤ t ≤ 1000) — the number of test cases. Each test case consists of a single line containing three digits a, b, and c (0 ≤ a, b, c ≤ 9).",
    outputSpec:
      "For each testcase, output 'YES' if any two digits sum to 10 or more, otherwise output 'NO'.",
    sampleInput: "5\n8 1 2\n4 4 5\n9 9 9\n0 0 0\n8 5 3",
    sampleOutput: "YES\nNO\nYES\nNO\nYES",
  },
  {
    id: "1742B",
    contestId: 1742,
    index: "B",
    name: "Increasing",
    rating: 800,
    tags: ["greedy", "sortings"],
    solvedCount: 42100,
    timeLimit: "1.0s",
    memoryLimit: "256MB",
    statement:
      "You are given an array a of n positive integers. Determine if, by rearranging the elements, you can make the array strictly increasing.",
    inputSpec:
      "The first line contains t (1 ≤ t ≤ 100) — the number of test cases. Each testcase has n followed by array elements.",
    outputSpec: "For each testcase output YES or NO.",
    sampleInput: "3\n4\n1 1 1 1\n3\n2 1 4\n1\n10",
    sampleOutput: "NO\nYES\nYES",
  },
  {
    id: "1915C",
    contestId: 1915,
    index: "C",
    name: "Can I Square?",
    rating: 900,
    tags: ["binary search", "math"],
    solvedCount: 38200,
    timeLimit: "1.0s",
    memoryLimit: "256MB",
    statement:
      "Calin has n buckets, the i-th containing a_i square wooden blocks of size 1x1. Can Calin assemble a large square using ALL blocks without leftovers?",
    inputSpec: "The first line contains t. Next lines specify n and the bucket block counts.",
    outputSpec: "Output YES if total sum is a perfect square, else NO.",
    sampleInput: "5\n1\n9\n2\n14 2\n7\n1 2 3 4 5 6 7\n6\n1 3 5 7 9 11\n4\n2 2 2 2",
    sampleOutput: "YES\nYES\nNO\nYES\nNO",
  },
  {
    id: "1873C",
    contestId: 1873,
    index: "C",
    name: "Target Practice",
    rating: 800,
    tags: ["implementation", "math"],
    solvedCount: 36700,
    timeLimit: "1.0s",
    memoryLimit: "256MB",
    statement:
      "A 10x10 target has 5 scoring rings. The outermost ring is worth 1 point, moving inward to 5 points for the center 2x2. Calculate total score of arrows hit.",
    inputSpec: "10 lines of 10 characters each representing the target ('.' empty, 'X' arrow).",
    outputSpec: "Output the sum of ring values for all 'X'.",
    sampleInput: "1\n..........\n...X......\n..........\n.....X....\n..........\n..........\n..X.......\n..........\n.....X....\n..........",
    sampleOutput: "13",
  },
  {
    id: "1676D",
    contestId: 1676,
    index: "D",
    name: "X-Sum",
    rating: 1000,
    tags: ["brute force", "implementation"],
    solvedCount: 29500,
    timeLimit: "2.0s",
    memoryLimit: "256MB",
    statement:
      "Given an n×m chessboard where each square has a non-negative integer value. Place a bishop such that the sum of all squares attacked along its two diagonals is maximized.",
    inputSpec: "Matrix dimensions n, m followed by grid cells.",
    outputSpec: "Single integer: maximum diagonal sum.",
    sampleInput: "4\n4 4\n1 2 2 1\n2 4 2 4\n2 2 3 1\n2 4 2 4",
    sampleOutput: "20",
  },
  {
    id: "1352C",
    contestId: 1352,
    index: "C",
    name: "K-th Not Divisible by n",
    rating: 1200,
    tags: ["binary search", "math"],
    solvedCount: 65120,
    timeLimit: "1.0s",
    memoryLimit: "256MB",
    statement:
      "You are given two positive integers n and k. Print the k-th positive integer that is not divisible by n.",
    inputSpec: "Test cases with integers n and k (2 ≤ n ≤ 10^9, 1 ≤ k ≤ 10^9).",
    outputSpec: "The k-th integer not divisible by n.",
    sampleInput: "6\n3 7\n4 12\n2 1000000000\n7 97\n1000000000 1000000000\n2 1",
    sampleOutput: "10\n15\n1999999999\n113\n1000000001\n1",
  },
  {
    id: "1807D",
    contestId: 1807,
    index: "D",
    name: "Odd Queries",
    rating: 1100,
    tags: ["data structures", "implementation"],
    solvedCount: 31200,
    timeLimit: "2.0s",
    memoryLimit: "256MB",
    statement:
      "Given an array a of n elements and q queries. Each query replaces subarray [l, r] with value k. Determine if the new array sum is odd without actually mutating the array.",
    inputSpec: "Prefix sums problem with range queries.",
    outputSpec: "YES if sum is odd, NO otherwise.",
    sampleInput: "2\n5 5\n2 2 1 3 2\n2 3 3\n2 3 4\n1 5 5\n1 4 9\n2 4 3",
    sampleOutput: "YES\nYES\nYES\nNO\nYES",
  },
  {
    id: "1899E",
    contestId: 1899,
    index: "E",
    name: "Queue Sort",
    rating: 1400,
    tags: ["greedy", "sortings"],
    solvedCount: 14300,
    timeLimit: "1.0s",
    memoryLimit: "256MB",
    statement:
      "Given an array of n integers. You repeatedly take the first element, and if it is strictly greater than the next element, move it to the end. Find the minimum steps to sort the array or -1 if impossible.",
    inputSpec: "Array length n and elements a_1, ..., a_n.",
    outputSpec: "Minimum steps or -1.",
    sampleInput: "4\n4\n2 3 1 4\n3\n1 2 3\n3\n3 2 1\n4\n2 1 2 3",
    sampleOutput: "2\n0\n-1\n1",
  },
  {
    id: "1950D",
    contestId: 1950,
    index: "D",
    name: "Product of Binary Decimals",
    rating: 1300,
    tags: ["brute force", "math", "number theory"],
    solvedCount: 18200,
    timeLimit: "3.0s",
    memoryLimit: "256MB",
    statement:
      "A binary decimal is a decimal number consisting only of digits 0 and 1. Determine if a given positive integer n can be represented as the product of one or more binary decimals.",
    inputSpec: "t test cases, integer n (1 ≤ n ≤ 10^5).",
    outputSpec: "YES if factorizable into binary decimals, NO otherwise.",
    sampleInput: "5\n121\n1\n14641\n12221\n1011",
    sampleOutput: "YES\nYES\nYES\nNO\nYES",
  },
  {
    id: "1619E",
    contestId: 1619,
    index: "E",
    name: "MEX and Increments",
    rating: 1700,
    tags: ["constructive algorithms", "data structures", "dp", "greedy"],
    solvedCount: 8900,
    timeLimit: "2.0s",
    memoryLimit: "256MB",
    statement:
      "For each i from 0 to n, find the minimum number of operations to make the MEX of the array equal to i, or output -1 if impossible.",
    inputSpec: "Array elements up to n.",
    outputSpec: "n + 1 integers for MEX 0 through n.",
    sampleInput: "5\n3\n0 1 3\n7\n0 1 2 3 4 3 2\n4\n3 0 0 0\n7\n4 6 2 3 5 0 5\n1\n4000",
    sampleOutput: "1 1 0 -1\n1 1 2 2 3 4 5 -1\n3 2 -1 -1 -1\n1 2 2 3 4 5 6 7\n0 -1",
  },
  {
    id: "1777C",
    contestId: 1777,
    index: "C",
    name: "Quiz Master",
    rating: 1700,
    tags: ["binary search", "number theory", "two pointers"],
    solvedCount: 9400,
    timeLimit: "2.0s",
    memoryLimit: "256MB",
    statement:
      "Select a subset of students such that for every topic 1 ≤ j ≤ m, at least one student knows topic j (student with proficiency a_i knows topic j if j divides a_i). Minimize max(a_i) - min(a_i).",
    inputSpec: "n, m and array a.",
    outputSpec: "Minimum difference or -1 if impossible.",
    sampleInput: "3\n2 4\n3 7\n4 4\n1 2 3 4\n4 4\n2 2 3 3",
    sampleOutput: "-1\n3\n1",
  },
  {
    id: "1842C",
    contestId: 1842,
    index: "C",
    name: "Tenzing and Balls",
    rating: 1600,
    tags: ["dp", "greedy"],
    solvedCount: 11200,
    timeLimit: "1.0s",
    memoryLimit: "256MB",
    statement:
      "Tenzing has n balls in a row, each with a color. In one step, if ball i and j (i < j) have the same color, he can remove all balls from i to j inclusive. Find the maximum number of balls he can remove.",
    inputSpec: "Array of ball colors.",
    outputSpec: "Max balls removed.",
    sampleInput: "2\n5\n1 2 2 3 3\n5\n1 2 1 2 1",
    sampleOutput: "4\n5",
  },
];

export const SAMPLE_CONTESTS: CFContestItem[] = [
  {
    id: 2042,
    name: "ICPC AAST Aswan Qualification Round #1 (Div. 2 + Div. 3)",
    writers: ["ziad_mentor", "amr_aswan"],
    startTime: new Date(Date.now() + 2 * 24 * 3600 * 1000 + 4 * 3600 * 1000).toISOString(),
    durationMinutes: 300,
    type: "ICPC",
    division: "Div. 2",
    registeredCount: 84,
    status: "BEFORE",
  },
  {
    id: 2041,
    name: "AASTMT Upper Egypt Sprint Contest 2026",
    writers: ["kareem_icpc", "omar_coach"],
    startTime: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
    durationMinutes: 180,
    type: "CF",
    division: "Div. 3",
    registeredCount: 112,
    status: "BEFORE",
  },
  {
    id: 2038,
    name: "AAST Aswan Weekly Practice Round #14",
    writers: ["ziad_mentor"],
    startTime: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
    durationMinutes: 150,
    type: "CF",
    division: "Div. 3",
    registeredCount: 96,
    status: "FINISHED",
  },
  {
    id: 2035,
    name: "ICPC AAST Autumn Championship 2025 (Official Replay)",
    writers: ["amr_aswan", "nour_hassan"],
    startTime: new Date(Date.now() - 12 * 24 * 3600 * 1000).toISOString(),
    durationMinutes: 300,
    type: "ICPC",
    division: "Div. 1",
    registeredCount: 140,
    status: "FINISHED",
  },
];

export const SAMPLE_BLOGS: CFBlogPost[] = [
  {
    id: "blog-1",
    title: "ICPC AAST Aswan: Division 2 & 3 Roadmaps and Codeforces Sync Online",
    author: "ziad_mentor",
    authorRating: 2240,
    date: "Oct 2, 2026",
    preview:
      "Welcome to the official ICPC AAST Aswan community portal! Our continuous training platform is synchronized directly with Codeforces. Read the roadmap and submission guidelines.",
    content:
      "Hello Codeforces and ICPC AAST Aswan Community!\n\nWe are thrilled to launch the new Codeforces-integrated training environment for all community groups: Beginners (Level 0), Level 0.5 (Accelerated), and Intermediate (Level 1). Whether you are training for ECPC or aiming to break 1600+ Expert on Codeforces, this platform tracks your solved submissions in real-time.\n\n### Key Rules:\n1. Solve problems directly on Codeforces or via our Submit panel.\n2. Ensure your Codeforces handle is linked in your profile settings.\n3. Training group sheets will refresh their solved status every 15 minutes.\n\nGood luck and high ratings to everyone!",
    tags: ["announcements", "icpc", "aswan", "training"],
    votes: 94,
    commentsCount: 32,
    isPinned: true,
  },
  {
    id: "blog-2",
    title: "Editorial: ICPC AAST Weekly Practice Round #14 (Problems A-F Breakdown)",
    author: "amr_aswan",
    authorRating: 1980,
    date: "Oct 1, 2026",
    preview:
      "Detailed analysis and editorial codes for Round #14. Focus topics: Dynamic Programming on Trees and Segment Trees with Lazy Propagation.",
    content:
      "Here are the complete editorials and video explanations for last Friday's contest.\n\n- Problem A (800): Simple greedy with parity checking.\n- Problem B (1100): Frequency array and sortings.\n- Problem C (1400): Two-pointers approach.\n- Problem D (1700): Dynamic programming on trees with memoization.\n\nCheck out the sample implementations below!",
    tags: ["editorial", "round-14", "dp", "trees"],
    votes: 68,
    commentsCount: 18,
  },
  {
    id: "blog-3",
    title: "How to prepare for ECPC 2026: From 1200 Pupil to 1900 Candidate Master",
    author: "nour_hassan",
    authorRating: 2150,
    date: "Sep 28, 2026",
    preview:
      "A structured retrospective on how our AAST Aswan team qualified for ACPC and how you should organize your 3-person team practice sessions.",
    content:
      "Qualifying for ACPC requires consistent problem-solving rather than sporadic bursts.\n\nThree fundamental principles:\n1. Solve +100 to +200 rating above your current level.\n2. Always upsolve 1 problem you couldn't solve during the 5 hours.\n3. Master template codes for DS, Graph flows, and String hashing.",
    tags: ["advice", "ecpc", "acpc", "training"],
    votes: 112,
    commentsCount: 45,
  },
];

export const SAMPLE_TOP_USERS: CFTopUser[] = [
  {
    rank: 1,
    handle: "ziad_mentor",
    rating: 2240,
    maxRating: 2310,
    solved: 1840,
    squad: "Intermediate (Level 1)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=ziad",
  },
  {
    rank: 2,
    handle: "nour_hassan",
    rating: 2150,
    maxRating: 2190,
    solved: 1620,
    squad: "Intermediate (Level 1)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=nour",
  },
  {
    rank: 3,
    handle: "amr_aswan",
    rating: 1980,
    maxRating: 2040,
    solved: 1410,
    squad: "Intermediate (Level 1)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=amr",
  },
  {
    rank: 4,
    handle: "kareem_code",
    rating: 1840,
    maxRating: 1890,
    solved: 990,
    squad: "Intermediate (Level 1)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=kareem",
  },
  {
    rank: 5,
    handle: "tariq_algo",
    rating: 1670,
    maxRating: 1720,
    solved: 820,
    squad: "Level 0.5 (Accelerated)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=tariq",
  },
  {
    rank: 6,
    handle: "sara_egypt",
    rating: 1540,
    maxRating: 1590,
    solved: 650,
    squad: "Level 0.5 (Accelerated)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=sara",
  },
  {
    rank: 7,
    handle: "mohamed_dev",
    rating: 1460,
    maxRating: 1510,
    solved: 540,
    squad: "Level 0.5 (Accelerated)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=mohamed",
  },
  {
    rank: 8,
    handle: "omar_nile",
    rating: 1380,
    maxRating: 1420,
    solved: 410,
    squad: "Beginners (Level 0)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=omar",
  },
  {
    rank: 9,
    handle: "salma_cf",
    rating: 1290,
    maxRating: 1330,
    solved: 340,
    squad: "Beginners (Level 0)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=salma",
  },
  {
    rank: 10,
    handle: "ahmed_beginner",
    rating: 1140,
    maxRating: 1190,
    solved: 210,
    squad: "Beginners (Level 0)",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=ahmed",
  },
];

export const SAMPLE_RECENT_ACTIONS: CFRecentAction[] = [
  {
    id: "act-1",
    type: "SUBMISSION",
    user: "mohamed_dev",
    userRating: 1460,
    target: "1850A - To My Critics",
    timeAgo: "4 mins ago",
    verdict: "Accepted",
  },
  {
    id: "act-2",
    type: "SUBMISSION",
    user: "sara_egypt",
    userRating: 1540,
    target: "1676D - X-Sum",
    timeAgo: "12 mins ago",
    verdict: "Accepted",
  },
  {
    id: "act-3",
    type: "SUBMISSION",
    user: "ahmed_beginner",
    userRating: 1140,
    target: "1742B - Increasing",
    timeAgo: "19 mins ago",
    verdict: "Wrong answer on test 3",
  },
  {
    id: "act-4",
    type: "BLOG",
    user: "amr_aswan",
    userRating: 1980,
    target: "Editorial: ICPC AAST Weekly Practice Round #14",
    timeAgo: "1 hour ago",
  },
  {
    id: "act-5",
    type: "SUBMISSION",
    user: "kareem_code",
    userRating: 1840,
    target: "1619E - MEX and Increments",
    timeAgo: "2 hours ago",
    verdict: "Accepted",
  },
];

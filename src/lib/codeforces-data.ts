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

export const SAMPLE_PROBLEMS: CFProblemItem[] = [];
export const SAMPLE_CONTESTS: CFContestItem[] = [];
export const SAMPLE_BLOGS: CFBlogPost[] = [];
export const SAMPLE_TOP_USERS: CFTopUser[] = [];
export const SAMPLE_RECENT_ACTIONS: CFRecentAction[] = [];

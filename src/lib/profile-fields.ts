// src/lib/profile-fields.ts
// Shared by the two profile surfaces: /trainee shows the signed-in trainee their
// own card, /profile/[username] shows any visitor the same one.

import { cairoDateString } from "@/lib/server-time";

const DAY_MS = 86_400_000;

const cairoDay = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Cairo",
});

export function formatCairoDay(date: Date): string {
  return cairoDay.format(date);
}

/** Codeforces counts membership in days then months, never years. */
export function memberSince(createdAt: Date, now: Date = new Date()): string {
  const days = Math.max(0, Math.floor((now.getTime() - createdAt.getTime()) / DAY_MS));
  if (days < 1) return "today";
  if (days < 30) return `${days} ${days === 1 ? "day" : "days"} ago`;
  const months = Math.floor(days / 30);
  return `${months} ${months === 1 ? "month" : "months"} ago`;
}

/** Standing among trainees by XP alone, matching the public scoreboard order. */
export function communityRank(users: { id: string; totalXp: number }[], userId: string) {
  const sorted = [...users].sort((a, b) => (b.totalXp || 0) - (a.totalXp || 0));
  const index = sorted.findIndex((user) => user.id === userId);
  return index === -1 ? null : index + 1;
}

/** Solves bucketed per day, on the same Cairo lab calendar the chart reads. */
export function activityBySolveDay(solves: { solvedAt: Date }[]) {
  const byDate: Record<string, number> = {};
  for (const solve of solves) {
    const key = cairoDateString(solve.solvedAt);
    byDate[key] = (byDate[key] ?? 0) + 1;
  }
  return byDate;
}

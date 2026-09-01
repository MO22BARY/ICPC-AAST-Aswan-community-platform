// src/lib/utils.ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** shadcn/ui standard class-merging helper */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a Date as "12 Aug 2025" */
export function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Codeforces rating -> color-coded rank title (for badges/heatmaps) */
export function cfRatingToRank(rating: number | null | undefined): {
  title: string;
  colorClass: string;
} {
  if (rating == null) return { title: "Unrated", colorClass: "text-gray-400" };
  if (rating < 1200) return { title: "Newbie", colorClass: "text-gray-500" };
  if (rating < 1400) return { title: "Pupil", colorClass: "text-green-500" };
  if (rating < 1600) return { title: "Specialist", colorClass: "text-cyan-500" };
  if (rating < 1900) return { title: "Expert", colorClass: "text-blue-500" };
  if (rating < 2100) return { title: "Candidate Master", colorClass: "text-purple-500" };
  if (rating < 2300) return { title: "Master", colorClass: "text-orange-500" };
  if (rating < 2400) return { title: "International Master", colorClass: "text-orange-500" };
  if (rating < 2600) return { title: "Grandmaster", colorClass: "text-red-500" };
  return { title: "Legendary Grandmaster", colorClass: "text-red-600" };
}

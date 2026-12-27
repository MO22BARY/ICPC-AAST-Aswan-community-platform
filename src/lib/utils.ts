// src/lib/utils.ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** shadcn/ui standard class-merging helper */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

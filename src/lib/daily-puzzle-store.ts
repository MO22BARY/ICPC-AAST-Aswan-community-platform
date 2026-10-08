// src/lib/daily-puzzle-store.ts
"use client";

import { MasterDailyPuzzle, INITIAL_MASTER_PUZZLES } from "./master-plan-data";

const PUZZLE_STORAGE_KEY = "icpc_aswan_today_puzzle";

export function getTodayDailyPuzzle(): MasterDailyPuzzle {
  const defaultToday = INITIAL_MASTER_PUZZLES[0];
  if (typeof window === "undefined") return defaultToday;

  try {
    const raw = localStorage.getItem(PUZZLE_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(defaultToday));
      return defaultToday;
    }
    const parsed = JSON.parse(raw);
    return parsed && parsed.id ? parsed : defaultToday;
  } catch {
    return defaultToday;
  }
}

export function saveTodayDailyPuzzle(puzzle: MasterDailyPuzzle): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(puzzle));
    window.dispatchEvent(new Event("aswan_puzzle_changed"));
  } catch (err) {
    console.error("Failed to save daily puzzle:", err);
  }
}

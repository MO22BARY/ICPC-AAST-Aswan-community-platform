// src/lib/daily-puzzle-store.ts
"use client";

import { useState, useEffect } from "react";
import { MasterDailyPuzzle, INITIAL_MASTER_PUZZLES } from "./master-plan-data";
import {
  subscribeDailyChallenge,
  saveDailyChallengeRealtime,
} from "./realtime-service";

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
    // Realtime sync to real Firestore database
    saveDailyChallengeRealtime(puzzle).catch((err) => {
      console.warn("Firestore realtime sync notice for daily puzzle:", err);
    });
  } catch (err) {
    console.error("Failed to save daily puzzle:", err);
  }
}

/**
 * React hook for live real-time sync with Firestore database
 */
export function useRealtimeDailyPuzzle(): {
  puzzle: MasterDailyPuzzle;
  isRealtimeSyncing: boolean;
  savePuzzle: (puz: MasterDailyPuzzle) => Promise<void>;
} {
  const [puzzle, setPuzzle] = useState<MasterDailyPuzzle>(getTodayDailyPuzzle);
  const [isRealtimeSyncing, setIsRealtimeSyncing] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const unsubscribe = subscribeDailyChallenge(
      (liveChallenge) => {
        if (liveChallenge && liveChallenge.title) {
          setPuzzle(liveChallenge);
          try {
            localStorage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(liveChallenge));
          } catch {
            // Ignore
          }
        }
        setIsRealtimeSyncing(false);
      },
      () => {
        setIsRealtimeSyncing(false);
      }
    );

    fetch("/api/puzzle")
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled && data.puzzle) {
          setPuzzle(data.puzzle);
          setIsRealtimeSyncing(false);
        }
      })
      .catch(() => {
        // Firestore subscription remains as a compatibility fallback.
      });

    // 2. Also listen for local window events
    const handleLocal = () => {
      setPuzzle(getTodayDailyPuzzle());
    };
    window.addEventListener("aswan_puzzle_changed", handleLocal);

    return () => {
      cancelled = true;
      unsubscribe();
      window.removeEventListener("aswan_puzzle_changed", handleLocal);
    };
  }, []);

  const savePuzzle = async (newPuzzle: MasterDailyPuzzle) => {
    const response = await fetch("/api/puzzle", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newPuzzle),
    });
    if (!response.ok) {
      throw new Error("Failed to save the daily puzzle to the database.");
    }
    const data = await response.json();
    const savedPuzzle = data.puzzle || newPuzzle;
    setPuzzle(savedPuzzle);
    saveTodayDailyPuzzle(savedPuzzle);
  };

  return { puzzle, isRealtimeSyncing, savePuzzle };
}

"use client";

import { useEffect, useState } from "react";
import { MasterDailyPuzzle } from "./master-plan-data";

export function useRealtimeDailyPuzzle(): {
  puzzle: MasterDailyPuzzle | null;
  isRealtimeSyncing: boolean;
  /** id/date are server-owned: the API keys the puzzle on the current Cairo day. */
  savePuzzle: (puzzle: Omit<MasterDailyPuzzle, "id" | "date">) => Promise<void>;
} {
  const [puzzle, setPuzzle] = useState<MasterDailyPuzzle | null>(null);
  const [isRealtimeSyncing, setIsRealtimeSyncing] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/puzzle")
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed to load today's puzzle");
        const data = await response.json();
        if (!cancelled) setPuzzle(data.puzzle || null);
      })
      .catch((error) => {
        console.error("Failed to load today's puzzle from the database:", error);
        if (!cancelled) setPuzzle(null);
      })
      .finally(() => {
        if (!cancelled) setIsRealtimeSyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const savePuzzle = async (newPuzzle: Omit<MasterDailyPuzzle, "id" | "date">) => {
    const response = await fetch("/api/puzzle", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newPuzzle),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || "Failed to save today's puzzle.");
    }
    setPuzzle(data.puzzle);
  };

  return { puzzle, isRealtimeSyncing, savePuzzle };
}

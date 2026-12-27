"use client";

import { useEffect } from "react";
import { useApi } from "@/hooks/use-api";
import { apiErrorMessage } from "./api-error";
import { MasterDailyPuzzle } from "./master-plan-data";
import { cairoDateString } from "./server-time";

/** Today's puzzle: `undefined` until the server has answered, null on a day without one. */
export function useDailyPuzzle() {
  const { data, setData, failed, refetch } = useApi<{ puzzle: MasterDailyPuzzle | null }>("/api/puzzle");

  // A page left open over midnight must not keep offering yesterday's puzzle.
  useEffect(() => {
    let day = cairoDateString();
    const timer = setInterval(() => {
      const today = cairoDateString();
      if (today === day) return;
      day = today;
      refetch();
    }, 30_000);
    return () => clearInterval(timer);
  }, [refetch]);

  /** id and date are the server's: it keys the puzzle on the current Cairo day. */
  const savePuzzle = async (puzzle: Omit<MasterDailyPuzzle, "id" | "date">): Promise<void> => {
    const response = await fetch("/api/puzzle", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(puzzle),
    });
    const saved = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(apiErrorMessage(saved, "Failed to save today's puzzle."));
    setData({ puzzle: saved.puzzle });
  };

  return { puzzle: data?.puzzle, failed, refetch, savePuzzle };
}

"use client";

import { useEffect } from "react";
import { useApi } from "@/hooks/use-api";
import { MasterDailyPuzzle } from "./master-plan-data";
import { cairoDateString } from "./server-time";

/** Runs `refetch` when the lab day turns, for a page left open over midnight. */
function useNewDay(refetch: () => void) {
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
}

/** Today's puzzle: `undefined` until the server has answered, null on a day without one. */
export function useDailyPuzzle() {
  const { data, failed, refetch } = useApi<{ puzzle: MasterDailyPuzzle | null }>("/api/puzzle");
  useNewDay(refetch);
  return { puzzle: data?.puzzle, failed, refetch };
}

export interface PuzzleDay {
  date: string;
  puzzle: MasterDailyPuzzle | null;
}

/** Today and the days after it, for the staff who write the puzzles. */
export function usePuzzleSchedule() {
  const { data, failed, refetch } = useApi<{ days: PuzzleDay[] }>("/api/puzzle/schedule");
  useNewDay(refetch);
  return { days: data?.days, failed, refetch };
}

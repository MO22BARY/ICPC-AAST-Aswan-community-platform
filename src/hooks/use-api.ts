// src/hooks/use-api.ts
"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Reads one of our GET routes when the component appears, and again on `refetch`.
 * `data` is null until the first answer. `failed` keeps "could not be loaded" apart from
 * "there is nothing here", which is a statement about the data; a list that was already
 * on screen stays there when a later read fails.
 */
export function useApi<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const refetch = useCallback(() => setRound((n) => n + 1), []);

  useEffect(() => {
    let current = true;
    setFailed(false);
    fetch(url)
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const body: T = await response.json();
        if (current) setData(body);
      })
      .catch((error) => {
        console.error(`Could not load ${url}:`, error);
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [url, round]);

  return { data, setData, failed, refetch };
}

// src/components/duels/team/use-team-duels.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import type { TeamDuelListItem } from "@/lib/team-duel-store";

const POLL_MS = 15_000;
/** How long a finished duel still greets its players with the result. */
const RESULT_SHOWN_MS = 24 * 60 * 60_000;
/** The last result this browser closed, so a refresh does not bring it back. */
const CLOSED_KEY = "team-duel-closed";

const showInAddress = (duelId: string | null) =>
  window.history.replaceState(null, "", duelId ? `/duels?team=${encodeURIComponent(duelId)}` : "/duels");

/** The team duels of the arena, and which of them are open on the page. */
export function useTeamDuels(live: boolean, linkedId: string | null) {
  const [duels, setDuels] = useState<TeamDuelListItem[]>([]);
  const [opened, setOpened] = useState<string | null>(linkedId);
  const [closed, setClosed] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/team-duels", { cache: "no-store" });
      const body = await res.json();
      if (res.ok) setDuels(body.duels);
    } catch {
      // The next round asks again; what is on show stays.
    }
  }, []);

  useEffect(() => {
    try {
      setClosed(window.localStorage.getItem(CLOSED_KEY));
    } catch {
      // Private browsing: a closed result comes back with the next visit.
    }
  }, []);

  useEffect(() => {
    const load = () => {
      if (!document.hidden) void reload();
    };
    load();
    // A tab opened in the background loads when somebody looks at it.
    document.addEventListener("visibilitychange", load);
    const timer = live ? window.setInterval(load, POLL_MS) : undefined;
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [live, reload]);

  const mine = duels.filter((d) => d.mine);
  const running = mine.find((d) => d.status !== "COMPLETED");
  const result = mine.find(
    (d) => d.completedAt && d.id !== closed && Date.now() - new Date(d.completedAt).getTime() < RESULT_SHOWN_MS
  );
  const own = (running ?? result)?.id;

  const open = useCallback(
    (duelId: string) => {
      setOpened(duelId);
      showInAddress(duelId);
      void reload();
      // After the card is on the page.
      window.setTimeout(
        () => document.getElementById(`team-duel-${duelId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
        60
      );
    },
    [reload]
  );

  const resultId = result?.id;
  const close = useCallback(
    (duelId: string) => {
      setOpened(null);
      showInAddress(null);
      // Only the viewer's own result comes back by itself. Remembering another duel here would
      // forget which one they closed.
      if (duelId !== resultId) return;
      setClosed(duelId);
      try {
        window.localStorage.setItem(CLOSED_KEY, duelId);
      } catch {
        // Closed until the next visit.
      }
    },
    [resultId]
  );

  return {
    duels,
    /** The visitor's own duel first, then the one they opened. */
    shown: [...new Set([own, opened])].filter((id): id is string => Boolean(id)),
    playing: running !== undefined,
    open,
    close,
    reload,
  };
}

// src/components/codeforces/NextUpLine.tsx
"use client";

import { useEffect, useState } from "react";
import { BellRing, ChevronRight, MapPin } from "lucide-react";
import type { AttentionRow } from "@/components/codeforces/CodeforcesSidebar";
import { useMobilePanels } from "@/components/layout/mobile-panels";
import type { TrainingRoomRecord } from "@/lib/rooms-store";

const MINUTE_MS = 60_000;

/** "2 days", "5 h 12 min", "8 min": close enough for a line that is read in passing. */
function wait(ms: number): string {
  const minutes = Math.ceil(ms / MINUTE_MS);
  const days = Math.floor(minutes / 1440);
  if (days > 0) return `${days} ${days === 1 ? "day" : "days"}`;
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

/**
 * On a phone the sidebar waits behind the three dots. The two things people come for, the next
 * contest and their own room, stand above the feed there, and a press opens the rest.
 */
export function NextUpLine({
  attention,
  rooms,
}: {
  attention: AttentionRow[];
  rooms: TrainingRoomRecord[] | null;
}) {
  const { toggle } = useMobilePanels();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), MINUTE_MS);
    return () => clearInterval(timer);
  }, []);

  const next = attention.find((item) => Date.parse(item.startsAt) > now);
  const room = rooms?.[0];
  if (!next && !room) return null;

  return (
    <button
      type="button"
      onClick={() => toggle("sidebar")}
      aria-label="Next contest and your room. Open the community sidebar"
      className="mb-4 flex w-full items-center gap-3 rounded border border-gray-300 bg-white px-3.5 py-3 text-left text-xs text-gray-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-gray-300 lg:hidden"
    >
      <span className="min-w-0 flex-1 space-y-1.5">
        {next && (
          <span className="flex items-center gap-2">
            <BellRing className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" aria-hidden="true" />
            <bdi className="min-w-0 truncate font-bold text-gray-900 dark:text-gray-100">{next.title}</bdi>
            <span className="shrink-0 whitespace-nowrap">in {wait(Date.parse(next.startsAt) - now)}</span>
          </span>
        )}
        {room && (
          <span className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <bdi className="shrink-0 font-bold text-gray-900 dark:text-gray-100">{room.name}</bdi>
            <span className="min-w-0 truncate">
              {room.days} · {room.hours}
            </span>
          </span>
        )}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
    </button>
  );
}

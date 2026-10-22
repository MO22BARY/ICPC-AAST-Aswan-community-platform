// src/lib/podium-frame.ts
// The gold / silver / bronze frame that marks the top three of the community
// standings. Shared by the scoreboard rows, the podium cards and the profile
// avatar so the same place always draws the same ring.

const frames: Record<1 | 2 | 3, string> = {
  1: "ring-2 ring-amber-400 dark:ring-amber-500",
  2: "ring-2 ring-gray-300 dark:ring-zinc-400",
  3: "ring-2 ring-amber-700 dark:ring-amber-600",
};

export function podiumFrameClass(rank: number | null | undefined): string {
  return rank === 1 || rank === 2 || rank === 3 ? frames[rank] : "";
}

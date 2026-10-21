// src/components/data-display/rank-medal.tsx
import { cn } from "@/lib/utils";

export interface RankMedalProps {
  rank: number;
  size?: "sm" | "md";
  className?: string;
}

const medalStyles: Record<1 | 2 | 3, string> = {
  1: "bg-amber-400 text-amber-950",
  2: "bg-gray-300 text-gray-800",
  3: "bg-amber-700 text-amber-50",
};

export function RankMedal({ rank, size = "sm", className }: RankMedalProps) {
  const topThree = rank === 1 || rank === 2 || rank === 3;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-bold",
        size === "sm" ? "h-6 w-6 text-xs" : "h-7 w-7 text-sm",
        topThree
          ? medalStyles[rank]
          : "bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-zinc-300",
        className
      )}
    >
      {rank}
    </span>
  );
}

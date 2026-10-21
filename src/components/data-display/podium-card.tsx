// src/components/data-display/podium-card.tsx
import { RankMedal } from "@/components/data-display/rank-medal";
import { cn } from "@/lib/utils";
import { Crown, Zap } from "lucide-react";

/* ------------------------------------------------------------------ *
 * XpPodiumCard — top-3 XP standings podium card (plain div surface,
 * used by MasterScoreboard). Same triple-duplication cleanup.
 * ------------------------------------------------------------------ */

export interface XpPodiumCardProps {
  rank: 1 | 2 | 3;
  name: string;
  cfHandle: string;
  group: string;
  xp: number;
}

const xpPodiumVariants: Record<
  1 | 2 | 3,
  {
    card: string;
    rankBadge?: string;
    name: string;
    handle: string;
    group: string;
    chip: string;
    zap: string;
  }
> = {
  1: {
    card: "order-1 sm:order-2 rounded-xl border-2 border-amber-400/80 dark:border-amber-500/60 bg-amber-50/30 dark:bg-amber-950/20 p-4 text-center flex flex-col justify-between space-y-3",
    name: "font-extrabold text-base text-gray-900 dark:text-zinc-100 truncate",
    handle: "text-xs font-mono text-amber-600 dark:text-amber-400 font-bold block truncate",
    group: "inline-block text-[11px] text-gray-500 dark:text-zinc-400 font-medium",
    chip: "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 font-mono font-extrabold text-base text-amber-600 dark:text-amber-400 ",
    zap: "w-4 h-4 text-amber-500 fill-amber-500",
  },
  2: {
    card: "order-2 sm:order-1 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-center flex flex-col justify-between space-y-3",
    rankBadge:
      "inline-flex items-center justify-center w-7 h-7 rounded-full bg-gray-200 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 text-xs font-bold font-mono",
    name: "font-bold text-sm text-gray-900 dark:text-zinc-100 truncate",
    handle: "text-xs font-mono text-sky-600 dark:text-sky-400 block truncate",
    group: "inline-block text-[11px] text-gray-500 dark:text-zinc-400",
    chip: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 font-mono font-bold text-sm text-gray-900 dark:text-zinc-100",
    zap: "w-3.5 h-3.5 text-amber-500 fill-amber-500",
  },
  3: {
    card: "order-3 sm:order-3 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-center flex flex-col justify-between space-y-3",
    rankBadge:
      "inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-800/80 text-white text-xs font-bold font-mono",
    name: "font-bold text-sm text-gray-900 dark:text-zinc-100 truncate",
    handle: "text-xs font-mono text-sky-600 dark:text-sky-400 block truncate",
    group: "inline-block text-[11px] text-gray-500 dark:text-zinc-400",
    chip: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 font-mono font-bold text-sm text-gray-900 dark:text-zinc-100",
    zap: "w-3.5 h-3.5 text-amber-500 fill-amber-500",
  },
};

export function XpPodiumCard({ rank, name, cfHandle, group, xp }: XpPodiumCardProps) {
  const v = xpPodiumVariants[rank];
  return (
    <div className={v.card}>
      <div className="space-y-1.5">
        {rank === 1 ? (
          <div className="inline-flex items-center justify-center text-amber-500">
            <Crown className="w-7 h-7" />
          </div>
        ) : (
          <div className={v.rankBadge}>{rank}</div>
        )}
        <div>
          <h3 className={v.name}>{name}</h3>
          {cfHandle ? <span className={v.handle}>@{cfHandle}</span> : null}
        </div>
        <span className={v.group}>{group}</span>
      </div>

      <div>
        <div className={v.chip}>
          <Zap className={v.zap} />
          <span>{xp.toLocaleString()} XP</span>
        </div>
      </div>
    </div>
  );
}

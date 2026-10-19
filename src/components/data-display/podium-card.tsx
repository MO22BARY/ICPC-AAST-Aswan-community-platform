// src/components/data-display/podium-card.tsx
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { RankMedal } from "@/components/data-display/rank-medal";
import { cn } from "@/lib/utils";
import { Crown, Zap } from "lucide-react";

/* ------------------------------------------------------------------ *
 * PodiumCard — top-3 rating/solves podium card (Card based, used by
 * ScoreboardView). The 1st/2nd/3rd variants were previously triple
 * duplicated inline; they are now a rank-keyed style map.
 * ------------------------------------------------------------------ */

export interface PodiumCardProps {
  rank: 1 | 2 | 3;
  name: string;
  /** Squad name or the "Unassigned" fallback (text is computed by the caller). */
  squadName: string;
  /** e.g. "1450 rating" or "Unrated" (text is computed by the caller). */
  ratingText: string;
  /** e.g. "12 solves" or "12 total solves" (text is computed by the caller). */
  solvesText: string;
}

const podiumVariants: Record<
  1 | 2 | 3,
  {
    card: string;
    avatar: string;
    avatarFallback: string;
    medal: string;
    medalSize: "sm" | "md";
    title: string;
    rating: string;
  }
> = {
  1: {
    card: "order-1 border-amber-400 bg-amber-50/40 shadow-sm sm:order-2 dark:border-amber-700/60 dark:bg-amber-950/20",
    avatar: "h-20 w-20 border-2 border-amber-400",
    avatarFallback: "text-xl",
    medal: "shadow text-amber-950",
    medalSize: "md",
    title: "text-lg font-bold",
    rating: "text-base font-bold text-amber-600 dark:text-amber-400",
  },
  2: {
    card: "order-2 border-slate-300 bg-slate-50/50 sm:order-1 dark:border-slate-800 dark:bg-slate-900/30",
    avatar: "h-16 w-16 border-2 border-slate-400",
    avatarFallback: "text-lg",
    medal: "shadow text-slate-800",
    medalSize: "sm",
    title: "text-base",
    rating: "font-semibold",
  },
  3: {
    card: "order-3 border-amber-700/30 bg-amber-900/5 sm:order-3 dark:border-amber-800/40 dark:bg-amber-950/10",
    avatar: "h-16 w-16 border-2 border-amber-700/50",
    avatarFallback: "text-lg",
    medal: "shadow text-white",
    medalSize: "sm",
    title: "text-base",
    rating: "font-semibold",
  },
};

export function PodiumCard({ rank, name, squadName, ratingText, solvesText }: PodiumCardProps) {
  const v = podiumVariants[rank];
  return (
    <Card className={v.card}>
      <CardHeader className="items-center pb-2 text-center">
        {rank === 1 && <Crown className="mb-1 h-6 w-6 text-amber-500" />}
        <div className="relative mb-2">
          <Avatar className={v.avatar}>
            <AvatarFallback className={v.avatarFallback}>{name.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <RankMedal
            rank={rank}
            size={v.medalSize}
            className={cn("absolute -bottom-1.5 -right-1.5", v.medal)}
          />
        </div>
        <CardTitle className={v.title}>{name}</CardTitle>
        <CardDescription className="text-xs">{squadName}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1 text-center text-sm">
        <p className={v.rating}>{ratingText}</p>
        <p className="text-xs text-muted-foreground">{solvesText}</p>
      </CardContent>
    </Card>
  );
}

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
    card: "order-1 sm:order-2 rounded-xl border-2 border-amber-400/80 dark:border-amber-500/60 bg-amber-50/30 dark:bg-amber-950/20 p-4 text-center shadow-xs flex flex-col justify-between space-y-3",
    name: "font-extrabold text-base text-slate-900 dark:text-slate-100 truncate",
    handle: "text-xs font-mono text-amber-600 dark:text-amber-400 font-bold block truncate",
    group: "inline-block text-[11px] text-slate-500 dark:text-slate-400 font-medium",
    chip: "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 font-mono font-extrabold text-base text-amber-600 dark:text-amber-400 shadow-xs",
    zap: "w-4 h-4 text-amber-500 fill-amber-500",
  },
  2: {
    card: "order-2 sm:order-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center shadow-xs flex flex-col justify-between space-y-3",
    rankBadge:
      "inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold font-mono",
    name: "font-bold text-sm text-slate-900 dark:text-slate-100 truncate",
    handle: "text-xs font-mono text-sky-600 dark:text-sky-400 block truncate",
    group: "inline-block text-[11px] text-slate-500 dark:text-slate-400",
    chip: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-slate-100",
    zap: "w-3.5 h-3.5 text-amber-500 fill-amber-500",
  },
  3: {
    card: "order-3 sm:order-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center shadow-xs flex flex-col justify-between space-y-3",
    rankBadge:
      "inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-800/80 text-white text-xs font-bold font-mono",
    name: "font-bold text-sm text-slate-900 dark:text-slate-100 truncate",
    handle: "text-xs font-mono text-sky-600 dark:text-sky-400 block truncate",
    group: "inline-block text-[11px] text-slate-500 dark:text-slate-400",
    chip: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-slate-100",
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
          <span className={v.handle}>@{cfHandle}</span>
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

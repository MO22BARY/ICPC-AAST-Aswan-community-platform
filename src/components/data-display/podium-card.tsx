// src/components/data-display/podium-card.tsx
import Link from "next/link";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { podiumFrameClass } from "@/lib/podium-frame";
import { displayNameClass } from "@/lib/community-title";
import { cn } from "@/lib/utils";
import { Crown } from "lucide-react";

export interface XpPodiumCardProps {
  /** The place, which two people share when their XP is equal. */
  rank: 1 | 2 | 3;
  /** Where it stands, left to right 2, 1, 3. */
  step: 1 | 2 | 3;
  /** How many others hold this place without a step of their own. */
  alsoTied?: number;
  name: string;
  username: string;
  cfHandle: string;
  /** The trainee's own photo, then their Codeforces userpic, then initials. */
  image: string | null;
  cfAvatar: string;
  cfRating: number | null;
  /** Names wear the community-role colour when one is painted, else the CF tier. */
  titleColor?: string | null;
  group: string;
  xp: number;
}

const METAL: Record<1 | 2 | 3, string> = {
  1: "from-amber-300 to-amber-400 text-amber-950 dark:from-amber-400 dark:to-amber-600",
  2: "from-slate-200 to-slate-300 text-slate-800 dark:from-slate-300 dark:to-slate-500 dark:text-slate-950",
  3: "from-orange-300 to-orange-400 text-orange-950 dark:from-orange-400 dark:to-orange-600",
};
/** Equal XP is the same height. */
const STEP: Record<1 | 2 | 3, string> = {
  1: "h-28 sm:h-36",
  2: "h-20 sm:h-28",
  3: "h-[4.5rem] sm:h-24",
};

/** One of the three steps under the best of the board: the person, and the block they stand on. */
export function XpPodiumCard({
  rank,
  step,
  alsoTied = 0,
  name,
  username,
  cfHandle,
  image,
  cfAvatar,
  cfRating,
  titleColor,
  group,
  xp,
}: XpPodiumCardProps) {
  const profile = `/profile/${encodeURIComponent(username)}`;
  return (
    <li className={cn("flex min-w-0 flex-col items-center justify-end text-center", step === 1 ? "order-2" : step === 2 ? "order-1" : "order-3")}>
      <Link
        href={profile}
        title={`${name}'s profile`}
        className="relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
      >
        {rank === 1 && (
          <Crown
            aria-hidden="true"
            className="absolute -top-6 left-1/2 h-6 w-6 -translate-x-1/2 fill-amber-400 text-amber-500"
          />
        )}
        <Avatar
          className={cn(
            rank === 1 ? "h-16 w-16 sm:h-20 sm:w-20" : "h-12 w-12 sm:h-16 sm:w-16",
            "bg-gray-100 ring-offset-2 ring-offset-white dark:bg-zinc-800 dark:ring-offset-zinc-900",
            podiumFrameClass(rank)
          )}
        >
          {/* A dead Codeforces userpic URL falls back to the initials. */}
          <AvatarImage src={image || cfAvatar || undefined} alt={`${name}'s profile photo`} />
          <AvatarFallback className="bg-gray-200 font-mono text-lg font-bold text-gray-700 dark:bg-zinc-800 dark:text-zinc-200">
            {(name || cfHandle).slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      </Link>
      <Link
        href={profile}
        className={cn(
          "cf-nav-tab mt-2.5 line-clamp-2 max-w-full break-words px-1 text-sm font-bold leading-tight hover:underline sm:text-base",
          displayNameClass(username, cfRating, titleColor)
        )}
      >
        <bdi>{name}</bdi>
      </Link>
      {cfHandle && (
        <CfHandleLink handle={cfHandle} className="mt-0.5 px-1 text-[11px] text-sky-600 dark:text-sky-400 sm:text-xs" />
      )}
      <span className="mt-0.5 hidden max-w-full truncate px-1 text-xs text-gray-600 dark:text-zinc-400 sm:block">{group}</span>
      <div
        className={cn(
          "mt-2.5 flex w-full flex-col items-center justify-center rounded-t-xl bg-gradient-to-b shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]",
          STEP[rank],
          METAL[rank]
        )}
      >
        <span className="text-2xl font-extrabold leading-none sm:text-4xl">
          <span className="sr-only">Place </span>
          {rank}
        </span>
        <span className="mt-1.5 font-mono text-xs font-bold sm:text-sm">{xp.toLocaleString()} XP</span>
        {alsoTied > 0 && <span className="text-[10px] font-semibold">and {alsoTied} more</span>}
      </div>
    </li>
  );
}

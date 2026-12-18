// src/components/data-display/podium-card.tsx
import Link from "next/link";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { podiumFrameClass } from "@/lib/podium-frame";
import { displayNameClass } from "@/lib/community-title";
import { cn } from "@/lib/utils";
import { Crown, Zap } from "lucide-react";

/* ------------------------------------------------------------------ *
 * XpPodiumCard — the top-3 XP standings cards. Each place wears its
 * metal (gold / silver / bronze) as a tinted surface, corner brackets
 * and a soft glow behind the framed photo.
 * ------------------------------------------------------------------ */

export interface XpPodiumCardProps {
  rank: 1 | 2 | 3;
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

interface Metal {
  card: string;
  bracket: string;
  glow: string;
  badge: string;
  chip: string;
}

const metals: Record<1 | 2 | 3, Metal> = {
  1: {
    card: "border-2 border-amber-400/90 bg-amber-50/60 shadow-[0_0_30px_-12px_rgba(245,158,11,0.8)] dark:border-amber-500/70 dark:bg-amber-500/10 dark:shadow-[0_0_34px_-12px_rgba(245,158,11,0.55)]",
    bracket: "border-amber-400 dark:border-amber-400/80",
    glow: "shadow-[0_0_20px_-2px_rgba(245,158,11,0.7)] dark:shadow-[0_0_22px_-2px_rgba(245,158,11,0.55)]",
    badge: "bg-amber-400 text-amber-950",
    chip: "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-400",
  },
  2: {
    card: "border border-zinc-300 bg-zinc-50 shadow-[0_0_26px_-14px_rgba(113,113,122,0.8)] dark:border-zinc-500/70 dark:bg-zinc-400/10 dark:shadow-[0_0_30px_-14px_rgba(161,161,170,0.5)]",
    bracket: "border-zinc-400 dark:border-zinc-400/70",
    glow: "shadow-[0_0_18px_-2px_rgba(113,113,122,0.6)] dark:shadow-[0_0_20px_-2px_rgba(161,161,170,0.5)]",
    badge: "bg-zinc-300 text-zinc-900 dark:bg-zinc-500 dark:text-zinc-50",
    chip: "border-zinc-400/50 bg-zinc-200/70 text-zinc-700 dark:bg-zinc-500/20 dark:text-zinc-200",
  },
  3: {
    card: "border border-orange-300 bg-orange-50/70 shadow-[0_0_26px_-14px_rgba(194,120,3,0.8)] dark:border-amber-600/70 dark:bg-orange-600/10 dark:shadow-[0_0_30px_-14px_rgba(217,119,6,0.5)]",
    bracket: "border-orange-500/80 dark:border-amber-500/80",
    glow: "shadow-[0_0_18px_-2px_rgba(194,120,3,0.6)] dark:shadow-[0_0_20px_-2px_rgba(217,119,6,0.5)]",
    badge: "bg-orange-700 text-orange-50 dark:bg-amber-600 dark:text-amber-50",
    chip: "border-orange-400/50 bg-orange-200/60 text-orange-800 dark:bg-amber-600/20 dark:text-amber-200",
  },
};

/** The four metal corners that make the card read as a framed award. */
function CornerFrame({ className }: { className: string }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-1.5">
      <span className={cn("absolute left-0 top-0 h-3 w-3 border-l-2 border-t-2", className)} />
      <span className={cn("absolute right-0 top-0 h-3 w-3 border-r-2 border-t-2", className)} />
      <span className={cn("absolute bottom-0 left-0 h-3 w-3 border-b-2 border-l-2", className)} />
      <span className={cn("absolute bottom-0 right-0 h-3 w-3 border-b-2 border-r-2", className)} />
    </span>
  );
}

export function XpPodiumCard({
  rank,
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
  const m = metals[rank];
  return (
    <div
      className={cn(
        "winter-podium-card relative flex flex-col justify-between space-y-3 rounded-xl p-4 text-center transition-transform duration-200 hover:-translate-y-0.5",
        `winter-podium-${rank}`,
        // Same grid row, so every card shares a bottom edge; the top margin only
        // lowers the top, which is what makes 1st read as the tallest step.
        rank === 1 && "order-1 sm:order-2",
        rank === 2 && "order-2 sm:order-1 sm:mt-6",
        rank === 3 && "order-3 sm:mt-12",
        m.card
      )}
    >
      <CornerFrame className={m.bracket} />

      <div className="space-y-1.5">
        <div className="relative inline-flex">
          {/* The photo opens the platform profile, like the name below it. */}
          <Link
            href={`/profile/${encodeURIComponent(username)}`}
            title={`${name}'s profile`}
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <Avatar
              className={cn(
                "h-16 w-16 border-2 border-white bg-gray-100 dark:border-zinc-900 dark:bg-zinc-800",
                podiumFrameClass(rank),
                m.glow
              )}
            >
              {/* A dead Codeforces userpic URL falls back to the initials. */}
              <AvatarImage src={image || cfAvatar || undefined} alt={`${name}'s profile photo`} />
              <AvatarFallback className="bg-gray-200 font-mono text-lg font-bold text-gray-700 dark:bg-zinc-800 dark:text-zinc-200">
                {(name || cfHandle).slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </Link>
          <span className="absolute -bottom-1 -right-2">
            {rank === 1 ? (
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-white text-amber-500 dark:border-zinc-900 dark:bg-zinc-900">
                <Crown className="h-3.5 w-3.5" />
              </span>
            ) : (
              <span
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-white font-mono text-[11px] font-bold dark:border-zinc-900",
                  m.badge
                )}
              >
                {rank}
              </span>
            )}
          </span>
        </div>
        <div>
          <Link
            href={`/profile/${encodeURIComponent(username)}`}
            className={cn(
              "cf-nav-tab block truncate hover:underline",
              rank === 1 ? "text-base font-extrabold" : "text-sm font-bold",
              displayNameClass(username, cfRating, titleColor)
            )}
          >
            {name}
          </Link>
          {cfHandle ? (
            <CfHandleLink
              handle={cfHandle}
              className={cn(
                "text-xs font-mono",
                rank === 1
                  ? "font-bold text-amber-600 dark:text-amber-400"
                  : "text-sky-600 dark:text-sky-400"
              )}
            />
          ) : null}
        </div>
        <span className="inline-block text-[11px] font-medium text-gray-500 dark:text-zinc-400">
          {group}
        </span>
      </div>

      <div>
        <div
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border font-mono font-bold",
            rank === 1 ? "px-3.5 py-1.5 text-base font-extrabold" : "px-3 py-1 text-sm",
            m.chip
          )}
        >
          <Zap className={rank === 1 ? "h-4 w-4 fill-current" : "h-3.5 w-3.5 fill-current"} />
          <span>{xp.toLocaleString()} XP</span>
        </div>
      </div>
    </div>
  );
}

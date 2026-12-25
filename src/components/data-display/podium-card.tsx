// src/components/data-display/podium-card.tsx
import Link from "next/link";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { podiumFrameClass } from "@/lib/podium-frame";
import { displayNameClass } from "@/lib/community-title";
import { cn } from "@/lib/utils";
import { Crown, Snowflake, Zap } from "lucide-react";

/* ------------------------------------------------------------------ *
 * XpPodiumCard — Frosted Ice-Crystal Championship frames for the top-3
 * XP standings. Double-layered crystalline pedestals with Gold (#1),
 * Glacial-Silver (#2), and Warm-Bronze (#3) metallic rims.
 * ------------------------------------------------------------------ */

export interface XpPodiumCardProps {
  /** The place, which two cards share when their XP is equal. */
  rank: 1 | 2 | 3;
  /** Which of the three steps the card stands on, left to right 2, 1, 3. */
  step: 1 | 2 | 3;
  /** How many others hold this place without a card of their own. */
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

interface Metal {
  card: string;
  innerFrame: string;
  bracket: string;
  glow: string;
  crest: string;
  crestLabel: string;
  badge: string;
  chip: string;
  topAccent: string;
}

const metals: Record<1 | 2 | 3, Metal> = {
  1: {
    card: "border-2 border-amber-400/90 bg-amber-50/70 shadow-[0_0_34px_-10px_rgba(245,158,11,0.75)] dark:border-amber-300/75 dark:bg-amber-500/10 dark:shadow-[0_0_40px_-10px_rgba(251,191,36,0.55)]",
    innerFrame: "border-amber-300/60 dark:border-amber-300/30",
    bracket: "border-amber-400 dark:border-amber-300",
    glow: "ring-2 ring-amber-400/70 shadow-[0_0_26px_-2px_rgba(245,158,11,0.75)] dark:ring-amber-300/75 dark:shadow-[0_0_28px_-2px_rgba(251,191,36,0.65)]",
    crest: "border-amber-400/70 bg-amber-100/90 text-amber-800 dark:border-amber-300/60 dark:bg-amber-400/20 dark:text-amber-200",
    crestLabel: "#1 CHAMPION",
    badge: "bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950",
    chip: "border-amber-400/70 bg-gradient-to-r from-amber-100 to-amber-50 text-amber-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] dark:border-amber-300/55 dark:from-amber-400/25 dark:to-amber-500/15 dark:text-amber-200",
    topAccent: "from-transparent via-amber-300 to-transparent",
  },
  2: {
    card: "border border-sky-300/80 bg-sky-50/60 shadow-[0_0_28px_-12px_rgba(56,189,248,0.55)] dark:border-cyan-300/65 dark:bg-cyan-500/10 dark:shadow-[0_0_34px_-12px_rgba(103,232,249,0.45)]",
    innerFrame: "border-sky-200/70 dark:border-cyan-300/25",
    bracket: "border-sky-400/85 dark:border-cyan-300/85",
    glow: "ring-2 ring-sky-300/70 shadow-[0_0_22px_-2px_rgba(56,189,248,0.55)] dark:ring-cyan-300/70 dark:shadow-[0_0_24px_-2px_rgba(103,232,249,0.55)]",
    crest: "border-sky-300/70 bg-sky-100/90 text-sky-800 dark:border-cyan-300/55 dark:bg-cyan-400/20 dark:text-cyan-100",
    crestLabel: "#2 RUNNER-UP",
    badge: "bg-gradient-to-br from-sky-200 to-slate-300 text-slate-900 dark:from-cyan-200 dark:to-sky-400 dark:text-slate-950",
    chip: "border-sky-300/70 bg-gradient-to-r from-sky-100 to-slate-50 text-sky-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] dark:border-cyan-300/50 dark:from-cyan-400/20 dark:to-sky-500/15 dark:text-cyan-100",
    topAccent: "from-transparent via-cyan-300 to-transparent",
  },
  3: {
    card: "border border-orange-300/85 bg-orange-50/65 shadow-[0_0_28px_-12px_rgba(234,88,12,0.5)] dark:border-orange-400/60 dark:bg-orange-500/10 dark:shadow-[0_0_32px_-12px_rgba(251,146,60,0.45)]",
    innerFrame: "border-orange-200/70 dark:border-orange-300/25",
    bracket: "border-orange-400/85 dark:border-orange-300/85",
    glow: "ring-2 ring-orange-400/65 shadow-[0_0_22px_-2px_rgba(234,88,12,0.5)] dark:ring-orange-300/65 dark:shadow-[0_0_24px_-2px_rgba(251,146,60,0.5)]",
    crest: "border-orange-300/70 bg-orange-100/90 text-orange-800 dark:border-orange-300/50 dark:bg-orange-400/20 dark:text-orange-200",
    crestLabel: "#3 PODIUM",
    badge: "bg-gradient-to-br from-orange-400 to-amber-700 text-orange-50",
    chip: "border-orange-300/70 bg-gradient-to-r from-orange-100 to-amber-50 text-orange-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] dark:border-orange-300/45 dark:from-orange-400/20 dark:to-amber-600/15 dark:text-orange-200",
    topAccent: "from-transparent via-orange-300 to-transparent",
  },
};

/** Double-layered crystalline corner brackets & inner frost bevel. */
function CrystallineFrame({
  bracketClass,
  innerFrameClass,
  topAccentClass,
}: {
  bracketClass: string;
  innerFrameClass: string;
  topAccentClass: string;
}) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r opacity-90",
          topAccentClass
        )}
      />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-1.5 rounded-[10px] border",
          innerFrameClass
        )}
      >
        <span className={cn("absolute -left-px -top-px h-3.5 w-3.5 rounded-tl-[8px] border-l-2 border-t-2", bracketClass)} />
        <span className={cn("absolute -right-px -top-px h-3.5 w-3.5 rounded-tr-[8px] border-r-2 border-t-2", bracketClass)} />
        <span className={cn("absolute -bottom-px -left-px h-3.5 w-3.5 rounded-bl-[8px] border-b-2 border-l-2", bracketClass)} />
        <span className={cn("absolute -bottom-px -right-px h-3.5 w-3.5 rounded-br-[8px] border-b-2 border-r-2", bracketClass)} />
      </span>
    </>
  );
}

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
  const m = metals[rank];
  return (
    <div
      className={cn(
        "winter-podium-card relative flex items-center gap-3 overflow-hidden rounded-2xl px-4 py-3.5 transition-all duration-200 hover:-translate-y-1 sm:flex-col sm:items-stretch sm:justify-between sm:gap-3.5 sm:pb-4 sm:pt-5 sm:text-center",
        `winter-podium-${rank}`,
        // Same grid row, so every card shares a bottom edge; the top margin only
        // lowers the top, which is what makes 1st read as the tallest step.
        step === 1 ? "order-1 sm:order-2" : step === 2 ? "order-2 sm:order-1" : "order-3",
        rank === 2 && "sm:mt-6",
        rank === 3 && "sm:mt-11",
        m.card
      )}
    >
      <CrystallineFrame
        bracketClass={m.bracket}
        innerFrameClass={m.innerFrame}
        topAccentClass={m.topAccent}
      />

      {/* Top Championship Crest Pill */}
      <div className="relative hidden justify-center sm:flex">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider",
            m.crest
          )}
        >
          {rank === 1 ? (
            <Crown className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Snowflake className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{m.crestLabel}</span>
        </span>
      </div>

      {/* Avatar + Identity */}
      <div className="relative flex min-w-0 flex-1 items-center gap-4 sm:block sm:flex-none sm:space-y-2">
        <div className="relative inline-flex shrink-0">
          <Link
            href={`/profile/${encodeURIComponent(username)}`}
            title={`${name}'s profile`}
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <Avatar
              className={cn(
                rank === 1 ? "h-14 w-14 sm:h-20 sm:w-20" : "h-12 w-12 sm:h-16 sm:w-16",
                "border-2 border-white bg-gray-100 dark:border-zinc-900 dark:bg-zinc-800",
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
          <span className="absolute -bottom-1 -right-1.5">
            {rank === 1 ? (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-md dark:border-zinc-900">
                <Crown className="h-3.5 w-3.5" />
              </span>
            ) : (
              <span
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-white font-mono text-[11px] font-extrabold shadow-sm dark:border-zinc-900",
                  m.badge
                )}
              >
                {rank}
              </span>
            )}
          </span>
        </div>

        <div className="min-w-0 space-y-0.5">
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
                  ? "font-bold text-amber-600 dark:text-amber-300"
                  : "text-sky-600 dark:text-cyan-300"
              )}
            />
          ) : null}
          {alsoTied > 0 && (
            <p className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">
              Tied with {alsoTied} more
            </p>
          )}
        </div>

        <span className="hidden rounded-full border border-gray-200/80 bg-white/50 px-2.5 py-0.5 text-[10px] font-semibold text-gray-600 dark:border-cyan-300/20 dark:bg-slate-900/50 dark:text-cyan-100/75 sm:inline-block">
          {group}
        </span>
      </div>

      {/* Bottom XP Energy Pill */}
      <div className="relative shrink-0 sm:pt-1">
        <div
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border font-mono font-extrabold",
            rank === 1 ? "px-3 py-1 text-sm sm:px-4 sm:py-1.5 sm:text-base" : "px-3 py-1 text-xs sm:px-3.5 sm:text-sm",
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

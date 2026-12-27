// src/components/data-display/podium-card.tsx
import Link from "next/link";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { displayNameClass } from "@/lib/community-title";
import { cn } from "@/lib/utils";
import { Crown } from "lucide-react";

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

/** Written out whole: the CSS build drops a class name it cannot find in the source. */
const METAL: Record<1 | 2 | 3, string> = { 1: "podium-1", 2: "podium-2", 3: "podium-3" };
const LABEL: Record<1 | 2 | 3, string> = { 1: "Champion", 2: "Runner-up", 3: "Third place" };
/** Words cut into the metal, and the XP in the metal's own colour on the card. */
const ON_METAL: Record<1 | 2 | 3, string> = { 1: "text-amber-950", 2: "text-slate-900", 3: "text-orange-950" };
const INK: Record<1 | 2 | 3, string> = {
  1: "text-amber-800 dark:text-amber-300",
  2: "text-slate-700 dark:text-slate-200",
  3: "text-orange-800 dark:text-orange-300",
};

/** The inner line of the frame with its four corners. */
function InnerFrame() {
  const corner = "absolute h-4 w-4 border-[color:var(--podium-line)]";
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-1.5 rounded-[10px]">
      <span className="absolute inset-0 rounded-[10px] border border-[color:var(--podium-line)] opacity-30" />
      <span className={cn(corner, "left-0 top-0 rounded-tl-[10px] border-l-2 border-t-2")} />
      <span className={cn(corner, "right-0 top-0 rounded-tr-[10px] border-r-2 border-t-2")} />
      <span className={cn(corner, "bottom-0 left-0 rounded-bl-[10px] border-b-2 border-l-2")} />
      <span className={cn(corner, "bottom-0 right-0 rounded-br-[10px] border-b-2 border-r-2")} />
    </span>
  );
}

// One leaf every 17 degrees, from the foot of the photo to just past its shoulder.
const LEAVES = Array.from({ length: 8 }, (_, i) => 14 + i * 17);

/** The champion's laurel, one branch either side of the photo. */
function Laurel() {
  return (
    <svg
      aria-hidden="true"
      viewBox="-70 -70 140 140"
      className="pointer-events-none absolute left-1/2 top-1/2 hidden h-[136px] w-[136px] -translate-x-1/2 -translate-y-1/2 fill-[color:var(--podium-line)] sm:block"
    >
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          {LEAVES.map((angle, i) => (
            <g key={angle} transform={`rotate(${-angle}) translate(0 55)`}>
              <path d="M0 0C5-5 13-6 18-2 12 3 5 4 0 0Z" transform={`rotate(-28) scale(${1 - i * 0.05})`} />
              <path d="M0 0C5-5 13-6 18-2 12 3 5 4 0 0Z" transform={`rotate(32) scale(${0.85 - i * 0.05})`} opacity="0.65" />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

/** One of the first three, in a gold, silver or bronze frame. */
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
  const first = rank === 1;
  return (
    <div
      className={cn(
        "podium-card relative flex items-center gap-3 overflow-hidden rounded-2xl px-4 py-3.5 transition-transform duration-200 hover:-translate-y-1 sm:flex-col sm:justify-between sm:gap-3 sm:px-5 sm:pb-5 sm:pt-5 sm:text-center",
        METAL[rank],
        // Same grid row, so every card shares a bottom edge; the top margin only
        // lowers the top, which is what makes 1st read as the tallest step.
        step === 1 ? "order-1 sm:order-2" : step === 2 ? "order-2 sm:order-1" : "order-3",
        rank === 2 && "sm:mt-7",
        rank === 3 && "sm:mt-12"
      )}
    >
      <InnerFrame />

      <span
        className={cn(
          "podium-plate relative hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-sm sm:inline-flex",
          ON_METAL[rank]
        )}
      >
        {first && <Crown className="h-3.5 w-3.5" aria-hidden="true" />}
        {LABEL[rank]}
      </span>

      <div className={cn("relative shrink-0", first && "sm:my-3")}>
        {first && <Laurel />}
        {/* The name below is the same link, so the keyboard stops there only. */}
        <Link
          href={profile}
          title={`${name}'s profile`}
          tabIndex={-1}
          aria-hidden="true"
          className="podium-metal relative block rounded-full p-[3px] shadow-md"
        >
          <Avatar
            className={cn(
              first ? "h-14 w-14 sm:h-[5.5rem] sm:w-[5.5rem]" : "h-12 w-12 sm:h-[4.5rem] sm:w-[4.5rem]",
              "border-2 border-[color:var(--podium-face)] bg-gray-100 dark:bg-zinc-800"
            )}
          >
            {/* A dead Codeforces userpic URL falls back to the initials. */}
            <AvatarImage src={image || cfAvatar || undefined} alt={`${name}'s profile photo`} />
            <AvatarFallback className="bg-gray-200 font-mono text-lg font-bold text-gray-700 dark:bg-zinc-800 dark:text-zinc-200">
              {(name || cfHandle).slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </Link>
        <span
          className={cn(
            "podium-plate absolute -bottom-2 left-1/2 inline-flex h-6 min-w-6 -translate-x-1/2 items-center justify-center rounded-full border-2 border-[color:var(--podium-face)] font-mono text-xs font-extrabold",
            ON_METAL[rank]
          )}
        >
          <span className="sr-only">Place </span>
          {rank}
        </span>
      </div>

      <div className="relative min-w-0 flex-1 sm:mt-1 sm:w-full sm:flex-none">
        <Link
          href={profile}
          className={cn(
            "cf-nav-tab block truncate font-bold leading-snug hover:underline",
            first ? "text-base sm:text-xl" : "text-sm sm:text-base",
            displayNameClass(username, cfRating, titleColor)
          )}
        >
          <bdi>{name}</bdi>
        </Link>
        {cfHandle && <CfHandleLink handle={cfHandle} className="text-xs text-sky-600 dark:text-sky-400" />}
        <span className="mt-0.5 hidden truncate text-xs text-gray-600 dark:text-zinc-400 sm:block">{group}</span>
        {alsoTied > 0 && (
          <p className="text-[11px] font-semibold text-gray-600 dark:text-zinc-300">Tied with {alsoTied} more</p>
        )}
      </div>

      <div className="relative shrink-0 sm:w-full">
        <span
          aria-hidden="true"
          className="mx-auto mb-2.5 hidden h-px w-4/5 bg-gradient-to-r from-transparent via-[color:var(--podium-line)] to-transparent sm:block"
        />
        <span className={cn("font-mono font-extrabold tabular-nums", first ? "text-lg sm:text-2xl" : "text-base sm:text-xl", INK[rank])}>
          {xp.toLocaleString("en")}
          <span className="ml-1 text-xs font-bold">XP</span>
        </span>
      </div>

      <span aria-hidden="true" className="podium-shine pointer-events-none absolute inset-0" />
    </div>
  );
}

// src/components/codeforces/CodeforcesBarsLogo.tsx
"use client";

import React from "react";
import Link from "next/link";
import { Snowflake } from "lucide-react";
import { AswanEmblem } from "@/components/common/AswanEmblem";
import { isWinterTheme, useCFTheme } from "@/context/CodeforcesThemeContext";

export function CodeforcesBarsLogo({
  size = "md",
  showSubtitle = true,
}: {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}) {
  const { theme } = useCFTheme();
  const isWinter = isWinterTheme(theme);
  const isArctic = theme === "arctic";
  const isSm = size === "sm";
  const isLg = size === "lg";

  const emblemDimension = isSm ? 38 : isLg ? 62 : 50;

  const titleClasses = isSm
    ? "text-sm sm:text-base"
    : isLg
    ? "text-2xl"
    : "text-base sm:text-lg md:text-[21px]";

  const subtitleClasses = isSm
    ? "text-[10px] sm:text-[11px]"
    : isLg
    ? "text-xs sm:text-sm"
    : "text-[11px] sm:text-xs md:text-[13px]";

  return (
    <Link
      href="/"
      className="cf-nav-tab inline-flex items-center gap-3 sm:gap-3.5 select-none"
    >
      {/* Official Community Emblem — swaps to the frosted Winter Camp crest in winter mode */}
      {isWinter ? (
        <div className="relative shrink-0 rounded-xl overflow-hidden border-2 border-[#9ecce2] bg-[#faf6ec] shadow-[0_0_14px_rgba(126,188,218,0.45),inset_0_1px_0_rgba(255,255,255,0.95)] flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/winter-camp-logo.jpg"
            alt="ICPC AAST Aswan Winter Camp Emblem"
            width={emblemDimension}
            height={emblemDimension}
            className="block object-cover"
            style={{ width: emblemDimension, height: emblemDimension }}
          />
        </div>
      ) : (
        <div className="relative shrink-0 rounded-lg overflow-hidden border border-amber-500/40 flex items-center justify-center bg-black">
          <AswanEmblem size={emblemDimension} />
        </div>
      )}

      {/* Brand Title, Iconic Motto & Winter Camp Badge */}
      <div className="flex flex-col justify-center leading-none">
        <div className="flex items-center">
          <span
            className={`font-mono font-black tracking-tight text-sky-700 dark:text-sky-400 uppercase ${titleClasses}`}
          >
            ICPC AAST ASWAN COMMUNITY
          </span>
        </div>

        {showSubtitle && (
          <span
            className={
              isArctic
                ? `font-mono font-semibold text-cyan-100/80 mt-1 tracking-tight ${subtitleClasses}`
                : `font-mono font-bold text-red-600 dark:text-red-400 mt-1 tracking-tight ${subtitleClasses}`
            }
          >
            Don&apos;t stop trying. Sometimes you will reach.
          </span>
        )}

        {isWinter && showSubtitle && !isSm && (
          <span
            className={
              isArctic
                ? "mt-1.5 inline-flex w-fit items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-950/70 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-cyan-200 shadow-[0_0_12px_rgba(56,189,248,0.25),inset_0_1px_0_rgba(186,235,255,0.25)]"
                : "mt-1.5 inline-flex w-fit items-center gap-1 rounded-full border border-[#a8cde0] bg-gradient-to-r from-[#eaf4f9] to-[#f8f4ea] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#2c5a75] shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]"
            }
          >
            <Snowflake
              className={isArctic ? "h-2.5 w-2.5 text-cyan-300" : "h-2.5 w-2.5 text-[#4a85a8]"}
              aria-hidden="true"
            />
            <span>WINTER CAMP &bull; 2027</span>
          </span>
        )}
      </div>
    </Link>
  );
}

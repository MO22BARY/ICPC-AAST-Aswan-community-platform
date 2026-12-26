// src/components/codeforces/CodeforcesBarsLogo.tsx
"use client";

import React from "react";
import Link from "next/link";
import { CommunityEmblem } from "@/components/common/CommunityEmblem";
import { isWinterTheme, useCFTheme } from "@/context/CodeforcesThemeContext";
import { COMMUNITY } from "@/config/community";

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
            src={COMMUNITY.winterLogo}
            alt={`${COMMUNITY.name} Winter Camp Emblem`}
            width={emblemDimension}
            height={emblemDimension}
            className="block object-cover"
            style={{ width: emblemDimension, height: emblemDimension }}
          />
        </div>
      ) : (
        <div className="relative shrink-0 rounded-lg overflow-hidden border border-amber-500/40 flex items-center justify-center bg-black">
          <CommunityEmblem size={emblemDimension} />
        </div>
      )}

      {/* Brand Title, Iconic Motto & Winter Camp Badge */}
      <div className="flex flex-col justify-center leading-none">
        <div className="flex items-center">
          <span
            className={`font-mono font-black tracking-tight text-sky-700 dark:text-sky-400 uppercase ${titleClasses}`}
          >
            {COMMUNITY.fullName}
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
            {COMMUNITY.motto}
          </span>
        )}
      </div>
    </Link>
  );
}

// src/components/codeforces/CodeforcesBarsLogo.tsx
import React from "react";
import Link from "next/link";
import { AswanEmblem } from "@/components/common/AswanEmblem";

export function CodeforcesBarsLogo({
  size = "md",
  showSubtitle = true,
}: {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}) {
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
      className="inline-flex items-center gap-3 sm:gap-3.5 group select-none transition-transform hover:-translate-y-0.5 duration-200"
    >
      {/* Official Community Logo (221.png Emblem) */}
      <div className="relative shrink-0 rounded-lg overflow-hidden border border-amber-500/40 shadow-xs transition-transform group-hover:scale-105 flex items-center justify-center bg-black">
        <AswanEmblem size={emblemDimension} />
      </div>

      {/* Brand Title & Iconic Motto */}
      <div className="flex flex-col justify-center leading-none">
        <div className="flex items-center">
          <span
            className={`font-mono font-black tracking-tight text-[#0038e0] dark:text-[#38bdf8] uppercase ${titleClasses}`}
          >
            ICPC AAST ASWAN COMMUNITY
          </span>
        </div>

        {showSubtitle && (
          <span
            className={`font-mono font-bold text-[#dc2626] dark:text-[#f87171] mt-1 tracking-tight ${subtitleClasses}`}
          >
            Don&apos;t stop trying. Sometimes you will reach.
          </span>
        )}
      </div>
    </Link>
  );
}

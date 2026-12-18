// src/components/codeforces/WinterCampBanner.tsx
"use client";

import React from "react";
import { Snowflake } from "lucide-react";
import { isWinterTheme, useCFTheme } from "@/context/CodeforcesThemeContext";

/**
 * Editorial Ukiyo-e parchment banner shown at the top of the community feed
 * while the Winter Camp theme is active. Renders nothing in Classic / Dark.
 */
export function WinterCampBanner() {
  const { theme } = useCFTheme();
  if (!isWinterTheme(theme)) return null;
  const isArctic = theme === "arctic";

  return (
    <section
      aria-label="ICPC AAST Aswan Winter Training Camp"
      className={
        isArctic
          ? "winter-banner winter-frost-cap relative mb-5 overflow-hidden rounded-xl border border-cyan-300/35 bg-[#0b1929]/85 px-4 py-3.5 backdrop-blur-md shadow-[inset_0_0_28px_rgba(56,189,248,0.22),inset_0_2px_0_rgba(186,235,255,0.4),0_8px_28px_rgba(2,10,20,0.55)] sm:px-6 sm:py-4"
          : "winter-banner winter-frost-cap relative mb-5 overflow-hidden rounded-xl border border-[#b4d2e2] bg-[#faf6ec]/90 px-4 py-3.5 backdrop-blur-md shadow-[inset_0_0_26px_rgba(176,218,240,0.34),inset_0_2px_0_rgba(255,255,255,0.95),0_6px_22px_rgba(45,70,88,0.1)] sm:px-6 sm:py-4"
      }
    >
      {/* Subtle frost snow-cap top sheen */}
      <div
        aria-hidden="true"
        className={
          isArctic
            ? "pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-cyan-400/20 via-cyan-100/80 to-cyan-400/20 opacity-90"
            : "pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#d8ebf4] via-white to-[#d8ebf4] opacity-90"
        }
      />
      {/* Inner double scroll frame */}
      <div
        aria-hidden="true"
        className={
          isArctic
            ? "pointer-events-none absolute inset-1.5 rounded-[7px] border border-cyan-300/20"
            : "pointer-events-none absolute inset-1.5 rounded-[7px] border border-[#dfd2b5]/90"
        }
      />

      <div className="relative flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Snowflake
              className={
                isArctic
                  ? "h-4 w-4 shrink-0 text-cyan-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.8)]"
                  : "h-4 w-4 shrink-0 text-[#4a7b98]"
              }
              aria-hidden="true"
            />
            <h1
              className={
                isArctic
                  ? "font-serif text-base font-bold tracking-wide text-cyan-50 drop-shadow-[0_0_12px_rgba(56,189,248,0.35)] sm:text-xl"
                  : "font-serif text-base font-bold tracking-wide text-[#1f2933] sm:text-xl"
              }
            >
              ICPC AAST ASWAN &bull; WINTER TRAINING CAMP
            </h1>
            <Snowflake
              className={
                isArctic
                  ? "hidden h-4 w-4 shrink-0 text-cyan-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.8)] sm:inline-block"
                  : "hidden h-4 w-4 shrink-0 text-[#4a7b98] sm:inline-block"
              }
              aria-hidden="true"
            />
          </div>
          <p
            className={
              isArctic
                ? "font-sans text-xs font-medium tracking-wide text-cyan-200/80"
                : "font-sans text-xs font-medium tracking-wide text-[#52606d]"
            }
          >
            Level 1 &amp; Level 2 Training &bull; Code the Cold
          </p>
        </div>

        {/* Right crest: mountain silhouette + code/snowflake mark + seal */}
        <div className="hidden items-center gap-3 sm:flex" aria-hidden="true">
          <svg
            viewBox="0 0 180 48"
            className="h-11 w-44 shrink-0"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M6 44L38 14L62 34L82 18L112 44H6Z"
              fill={isArctic ? "#16324a" : "#d4e2e8"}
              stroke={isArctic ? "#38bdf8" : "#5c7f94"}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M38 14L30 23L36 22L40 26L46 21L38 14Z"
              fill={isArctic ? "#cffafe" : "#fdfbf6"}
            />
            <path
              d="M82 18L75 25L80 24L84 27L89 23L82 18Z"
              fill={isArctic ? "#cffafe" : "#fdfbf6"}
            />
            <path
              d="M96 44L132 10L174 44H96Z"
              fill={isArctic ? "#1e4b6e" : "#6f95ab"}
              stroke={isArctic ? "#7dd3fc" : "#3b5d72"}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M132 10L120 22L126 20L132 25L138 20L144 22L132 10Z"
              fill={isArctic ? "#ecfeff" : "#fdfbf6"}
            />
            <path
              d="M4 44H176"
              stroke={isArctic ? "#38bdf8" : "#cbb994"}
              strokeOpacity={isArctic ? "0.45" : "1"}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>

          <div
            className={
              isArctic
                ? "flex items-center gap-1 rounded border border-cyan-400/35 bg-cyan-950/60 px-2.5 py-1 font-mono text-xs font-bold text-cyan-200"
                : "flex items-center gap-1 rounded border border-[#d6cab2] bg-[#f4eee0] px-2.5 py-1 font-mono text-xs font-bold text-[#3b5d72]"
            }
          >
            <span>&lt;/</span>
            <Snowflake className={isArctic ? "h-3.5 w-3.5 text-cyan-300" : "h-3.5 w-3.5 text-[#4a7b98]"} />
            <span>&gt;</span>
          </div>

          <div
            className={
              isArctic
                ? "flex h-7 w-7 items-center justify-center rounded-sm border border-cyan-300/50 bg-cyan-400/15 font-mono text-[9px] font-extrabold text-cyan-200"
                : "flex h-7 w-7 items-center justify-center rounded-sm border border-[#c2573c]/70 bg-[#c2573c]/10 font-mono text-[9px] font-extrabold text-[#b0462c]"
            }
          >
            WC
          </div>
        </div>
      </div>
    </section>
  );
}

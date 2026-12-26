// src/components/codeforces/WinterCampBanner.tsx
"use client";

import React from "react";
import { Snowflake } from "lucide-react";
import { isWinterTheme, useCFTheme } from "@/context/CodeforcesThemeContext";
import { COMMUNITY } from "@/config/community";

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
      aria-label={`${COMMUNITY.name} Winter Training Camp`}
      className={
        isArctic
          ? "winter-banner winter-frost-cap relative mb-5 overflow-hidden rounded-xl border border-cyan-100/60 bg-[#0d2238]/65 px-4 py-3.5 backdrop-blur-lg sm:px-6 sm:py-4"
          : "winter-banner winter-frost-cap relative mb-5 overflow-hidden rounded-xl border border-[#b4d2e2] bg-[#faf6ec]/90 px-4 py-3.5 backdrop-blur-md shadow-[inset_0_0_26px_rgba(176,218,240,0.34),inset_0_2px_0_rgba(255,255,255,0.95),0_6px_22px_rgba(45,70,88,0.1)] sm:px-6 sm:py-4"
      }
      style={
        isArctic
          ? {
              backgroundImage:
                "radial-gradient(ellipse 180px 56px at 0% 0%, rgba(235, 248, 255, 0.42), transparent 72%), radial-gradient(ellipse 180px 56px at 100% 0%, rgba(235, 248, 255, 0.4), transparent 72%), radial-gradient(ellipse 180px 52px at 0% 100%, rgba(205, 238, 255, 0.32), transparent 72%), radial-gradient(ellipse 180px 52px at 100% 100%, rgba(205, 238, 255, 0.32), transparent 72%), linear-gradient(160deg, rgba(28, 66, 102, 0.45) 0%, rgba(11, 28, 48, 0.72) 100%)",
            }
          : undefined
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
          <div className="flex items-start gap-2 sm:items-center">
            <Snowflake
              className={
                isArctic
                  ? "mt-0.5 h-4 w-4 shrink-0 text-cyan-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.8)] sm:mt-0"
                  : "mt-0.5 h-4 w-4 shrink-0 text-[#4a7b98] sm:mt-0"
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
              {COMMUNITY.name.toUpperCase()} &bull; WINTER TRAINING CAMP
            </h1>
            <Snowflake
              className={
                isArctic
                  ? "hidden h-4 w-4 shrink-0 text-cyan-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.8)] lg:inline-block"
                  : "hidden h-4 w-4 shrink-0 text-[#4a7b98] lg:inline-block"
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

        {/* Right crest: Arctic Night campfire + laptop + mountains OR Ukiyo-e mountains + seal */}
        {isArctic ? (
          <div className="hidden items-center sm:flex" aria-hidden="true">
            <svg
              viewBox="0 0 280 64"
              className="h-14 w-64 shrink-0"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <radialGradient id="arcticCampfireGlow" cx="50%" cy="65%" r="50%">
                  <stop offset="0%" stopColor="#fb923c" stopOpacity="0.55" />
                  <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="arcticPeakFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#26597d" />
                  <stop offset="100%" stopColor="#0f273d" />
                </linearGradient>
              </defs>

              {/* Soft warm campfire ambient glow */}
              <ellipse
                cx="152"
                cy="48"
                rx="46"
                ry="20"
                fill="url(#arcticCampfireGlow)"
                className="arctic-campfire-flame"
              />

              {/* Left snow-capped mountains */}
              <path
                d="M4 58L44 16L74 44L96 24L130 58H4Z"
                fill="url(#arcticPeakFill)"
                stroke="#7dd3fc"
                strokeOpacity="0.45"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path
                d="M44 16L32 29L40 27L45 32L52 26L58 29L44 16Z"
                fill="#e0f2fe"
                fillOpacity="0.92"
              />
              <path
                d="M96 24L88 33L94 31L98 35L104 31L96 24Z"
                fill="#e0f2fe"
                fillOpacity="0.88"
              />

              {/* Right snow-capped mountains */}
              <path
                d="M174 58L208 22L230 42L248 18L276 58H174Z"
                fill="url(#arcticPeakFill)"
                stroke="#7dd3fc"
                strokeOpacity="0.45"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path
                d="M208 22L198 33L205 31L210 35L217 31L208 22Z"
                fill="#e0f2fe"
                fillOpacity="0.88"
              />
              <path
                d="M248 18L238 30L245 28L250 33L257 28L248 18Z"
                fill="#f0f9ff"
                fillOpacity="0.94"
              />

              {/* Subtle starry sky specks */}
              <circle cx="24" cy="12" r="0.9" fill="#e0f2fe" opacity="0.7" />
              <circle cx="72" cy="9" r="0.7" fill="#bae6fd" opacity="0.6" />
              <circle cx="192" cy="11" r="0.9" fill="#e0f2fe" opacity="0.65" />
              <circle cx="264" cy="14" r="0.8" fill="#bae6fd" opacity="0.6" />

              {/* Soft snow drift hill beneath campfire & laptop */}
              <path
                d="M110 58C132 49 172 48 202 58H110Z"
                fill="#dbeafe"
                fillOpacity="0.82"
              />
              <path
                d="M2 58H278"
                stroke="#bae6fd"
                strokeOpacity="0.5"
                strokeWidth="1.2"
                strokeLinecap="round"
              />

              {/* </*> code mark floating above campfire */}
              <text
                x="118"
                y="24"
                fill="#bae6fd"
                fontFamily="monospace"
                fontSize="13"
                fontWeight="700"
                letterSpacing="1"
              >
                &lt;/&#10052;&gt;
              </text>

              {/* Cozy campfire logs */}
              <path d="M139 56L158 51" stroke="#92400e" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M140 51L158 56" stroke="#78350f" strokeWidth="2.8" strokeLinecap="round" />
              {/* Outer flame */}
              <path
                d="M149 33C154 39 157 44 156 49C155 53 152 54 149 54C145 54 142 52 142 48C142 43 145 38 149 33Z"
                fill="#f97316"
                className="arctic-campfire-flame"
              />
              {/* Inner bright flame */}
              <path
                d="M149 40C152 44 153 47 152 50C151.5 52 150 53 149 53C147 53 145.5 51.5 145.5 49C145.5 46 147 43 149 40Z"
                fill="#fde047"
                className="arctic-campfire-flame"
              />
              {/* Floating sparks */}
              <circle cx="145" cy="30" r="1" fill="#fed7aa" opacity="0.85" />
              <circle cx="154" cy="28" r="1.1" fill="#fde047" opacity="0.75" />

              {/* Cozy coder laptop beside campfire */}
              <rect
                x="164"
                y="40"
                width="20"
                height="13"
                rx="1.8"
                fill="#0b1929"
                stroke="#7dd3fc"
                strokeWidth="1.2"
              />
              <rect x="166.5" y="42.5" width="15" height="8" rx="0.8" fill="#1e3a5f" />
              <path d="M169 45.5H176M169 48H179" stroke="#38bdf8" strokeWidth="1" strokeLinecap="round" />
              <path
                d="M161 54.5H187L189 57H159L161 54.5Z"
                fill="#94a3b8"
                stroke="#cbd5e1"
                strokeWidth="0.6"
              />
            </svg>
          </div>
        ) : (
          <div className="hidden items-center gap-3 sm:flex" aria-hidden="true">
            <svg
              viewBox="0 0 180 48"
              className="h-11 w-44 shrink-0"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M6 44L38 14L62 34L82 18L112 44H6Z"
                fill="#d4e2e8"
                stroke="#5c7f94"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <path
                d="M38 14L30 23L36 22L40 26L46 21L38 14Z"
                fill="#fdfbf6"
              />
              <path
                d="M82 18L75 25L80 24L84 27L89 23L82 18Z"
                fill="#fdfbf6"
              />
              <path
                d="M96 44L132 10L174 44H96Z"
                fill="#6f95ab"
                stroke="#3b5d72"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <path
                d="M132 10L120 22L126 20L132 25L138 20L144 22L132 10Z"
                fill="#fdfbf6"
              />
              <path
                d="M4 44H176"
                stroke="#cbb994"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>

            <div className="flex items-center gap-1 rounded border border-[#d6cab2] bg-[#f4eee0] px-2.5 py-1 font-mono text-xs font-bold text-[#3b5d72]">
              <span>&lt;/</span>
              <Snowflake className="h-3.5 w-3.5 text-[#4a7b98]" />
              <span>&gt;</span>
            </div>

            <div className="flex h-7 w-7 items-center justify-center rounded-sm border border-[#c2573c]/70 bg-[#c2573c]/10 font-mono text-[9px] font-extrabold text-[#b0462c]">
              WC
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

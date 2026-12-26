// src/components/codeforces/CodeforcesFooter.tsx
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Code2, Facebook, Github, Linkedin, Youtube } from "lucide-react";
import { CommunityEmblem } from "@/components/common/CommunityEmblem";
import { DiscordMark } from "@/components/common/DiscordMark";
import { isWinterTheme, useCFTheme } from "@/context/CodeforcesThemeContext";
import { labOffsetLabel } from "@/lib/server-time";
import { COMMUNITY } from "@/config/community";

// Who built the platform — the same on every community's copy — is PROFILE_LINKS below.
// Where the community itself lives, each one drawn with its own mark. The YouTube
// share suffix is dropped — it carries nothing but tracking.
const CHANNEL_LINKS = [
  { label: "YouTube", href: COMMUNITY.channels.youtube, icon: Youtube },
  { label: "Codeforces", href: COMMUNITY.channels.codeforces, icon: Code2 },
  { label: "Facebook", href: COMMUNITY.channels.facebook, icon: Facebook },
  { label: "Discord", href: COMMUNITY.channels.discord, icon: DiscordMark },
].filter((link) => link.href);

const PROFILE_LINKS = [
  { label: "Codeforces", href: "https://codeforces.com/profile/3bdelbary", icon: Code2 },
  { label: "GitHub", href: "https://github.com/MO22BARY", icon: Github },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/3bdelbary", icon: Linkedin },
];

const FOOTER_LINK_CLASS =
  "rounded text-sky-700 dark:text-sky-400 hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-500";

export function CodeforcesFooter() {
  // Read once on mount: the offset flips with DST, and the server-rendered copy
  // must not claim a number that only holds for half the year.
  const [labOffset, setLabOffset] = useState("");
  const { theme } = useCFTheme();
  const isWinter = isWinterTheme(theme);
  useEffect(() => setLabOffset(labOffsetLabel()), []);

  return (
    <footer className="relative w-full bg-gray-50 dark:bg-zinc-900 border-t border-gray-300 dark:border-zinc-800 py-6 mt-12 text-xs text-gray-500 dark:text-gray-400 font-sans transition-colors duration-300 ease-in-out">
      <div className="max-w-[1240px] mx-auto px-4 flex flex-col items-center justify-center space-y-3 text-center">
        {/* Official Community Logo (or Winter Camp Emblem in winter modes) & Motto */}
        <Link
          href="/"
          className="cf-nav-tab inline-flex items-center gap-3 select-none"
        >
          {isWinter ? (
            <div className="relative shrink-0 rounded-xl overflow-hidden bg-[#faf6ec] border-2 border-[#9ecce2] shadow-[0_0_12px_rgba(126,188,218,0.4)] flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={COMMUNITY.winterLogo}
                alt={`${COMMUNITY.name} Winter Camp Emblem`}
                width={48}
                height={48}
                className="block h-12 w-12 object-cover"
              />
            </div>
          ) : (
            <div className="relative shrink-0 rounded-lg overflow-hidden bg-black border border-amber-500/40 flex items-center justify-center">
              <CommunityEmblem size={48} />
            </div>
          )}

          <div className="flex flex-col text-left justify-center leading-none">
            <span className="font-mono font-black tracking-tight text-base sm:text-lg text-sky-700 dark:text-sky-400 uppercase">
              {COMMUNITY.fullName}
            </span>
            <span className="font-mono font-bold text-[10px] sm:text-[11px] text-red-600 dark:text-red-400 mt-0.5 tracking-tight">
              {COMMUNITY.motto}
            </span>
          </div>
        </Link>

        {/* The community's own channels */}
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-1 text-[11px]">
          {CHANNEL_LINKS.map(({ label, href, icon: Icon }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 font-medium ${FOOTER_LINK_CLASS}`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>

        {/* Community Info */}
        <div className="text-[11px] space-y-1">
          <div className="text-gray-600 dark:text-gray-400 font-mono">
            &copy; {COMMUNITY.copyright} &bull; Official Competitive Programming Platform
          </div>
          <div className="text-gray-500 dark:text-gray-400 text-[10px] font-mono">
            Server time{labOffset ? ` (${labOffset})` : ""}
            {COMMUNITY.supportedBy && <> &bull; Supported by {COMMUNITY.supportedBy}</>}
          </div>
        </div>
        {/* Who built it, and where to find them */}
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <span className="text-[11px] font-mono text-gray-600 dark:text-gray-400">
            Developed by{" "}
            <span className="font-bold text-gray-900 dark:text-gray-100">3bdelbary</span>
          </span>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {PROFILE_LINKS.map(({ label, href, icon: Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${FOOTER_LINK_CLASS}`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

// src/components/codeforces/CodeforcesFooter.tsx
"use client";

import React from "react";
import Link from "next/link";
import { Code2, Github, Linkedin } from "lucide-react";
import { AswanEmblem } from "@/components/common/AswanEmblem";

const PROFILE_LINKS = [
  { label: "Codeforces", href: "https://codeforces.com/profile/3bdelbary", icon: Code2 },
  { label: "GitHub", href: "https://github.com/MO22BARY", icon: Github },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/3bdelbary", icon: Linkedin },
];

const FOOTER_LINK_CLASS =
  "rounded text-sky-700 dark:text-sky-400 hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-500";

export function CodeforcesFooter() {
  return (
    <footer className="w-full bg-gray-50 dark:bg-zinc-900 border-t border-gray-300 dark:border-zinc-800 py-6 mt-12 text-xs text-gray-500 dark:text-gray-400 font-sans transition-colors duration-300 ease-in-out">
      <div className="max-w-[1240px] mx-auto px-4 flex flex-col items-center justify-center space-y-3 text-center">
        {/* Official Community Logo (221.png Emblem) & Motto */}
        <Link
          href="/"
          className="inline-flex items-center gap-3 select-none"
        >
          <div className="relative shrink-0 rounded-lg overflow-hidden bg-black border border-amber-500/40 flex items-center justify-center">
            <AswanEmblem size={48} />
          </div>

          <div className="flex flex-col text-left justify-center leading-none">
            <span className="font-mono font-black tracking-tight text-base sm:text-lg text-sky-700 dark:text-sky-400 uppercase">
              ICPC AAST ASWAN COMMUNITY
            </span>
            <span className="font-mono font-bold text-[10px] sm:text-[11px] text-red-600 dark:text-red-400 mt-0.5 tracking-tight">
              Don&apos;t stop trying. Sometimes you will reach.
            </span>
          </div>
        </Link>

        {/* Navigation */}
        <nav className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px]">
          <Link href="/register" className={FOOTER_LINK_CLASS}>
            Register
          </Link>
          <span aria-hidden="true">·</span>
          <a
            href="https://codeforces.com"
            target="_blank"
            rel="noopener noreferrer"
            className={FOOTER_LINK_CLASS}
          >
            Official Codeforces
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://icpc.global"
            target="_blank"
            rel="noopener noreferrer"
            className={FOOTER_LINK_CLASS}
          >
            ICPC Global
          </a>
        </nav>

        {/* Community Info */}
        <div className="text-[11px] space-y-1">
          <div className="text-gray-600 dark:text-gray-400 font-mono">
            &copy; 2026 ICPC AASTMT Aswan Community &bull; Official Competitive Programming Platform
          </div>
          <div className="text-gray-400 text-[10px] font-mono">
            Server time: UTC+3 &bull; Supported by AASTMT Aswan Campus &amp; Upper Egypt ICPC Hub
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

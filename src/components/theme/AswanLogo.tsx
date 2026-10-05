// src/components/theme/AswanLogo.tsx
import React from "react";
import Link from "next/link";
import { AswanEmblem } from "@/components/common/AswanEmblem";

export function AswanLogo({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-3 group select-none transition-transform hover:-translate-y-0.5 duration-200"
      title="ICPC AAST Aswan Community"
    >
      <div className="relative shrink-0 rounded-lg overflow-hidden border border-amber-500/40 shadow-xs transition-transform group-hover:scale-105 flex items-center justify-center bg-black">
        <AswanEmblem size={48} />
      </div>

      <div className="flex flex-col justify-center leading-none">
        <span className="font-mono font-black tracking-tight text-base sm:text-lg text-[#0038e0] dark:text-[#38bdf8] uppercase">
          ICPC AAST ASWAN COMMUNITY
        </span>
        <span className="font-mono font-bold text-[10px] sm:text-[11px] text-[#dc2626] dark:text-[#f87171] mt-1 tracking-tight">
          Don&apos;t stop trying. Sometimes you will reach.
        </span>
      </div>
    </Link>
  );
}

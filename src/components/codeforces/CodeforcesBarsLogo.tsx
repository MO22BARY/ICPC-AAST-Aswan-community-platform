// src/components/codeforces/CodeforcesBarsLogo.tsx
import React from "react";
import Link from "next/link";

export function CodeforcesBarsLogo({
  size = "md",
  showSubtitle = true,
}: {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 group select-none">
      {/* Iconic 3 colored bars */}
      <div className="flex items-end gap-1 shrink-0 h-8 pb-0.5">
        {/* Yellow Bar (Short) */}
        <div className="w-1.5 h-3.5 bg-[#f59e0b] rounded-t-[1.5px] transition-transform group-hover:scale-y-110" />
        {/* Blue Bar (Medium) */}
        <div className="w-1.5 h-5.5 bg-[#2563eb] rounded-t-[1.5px] transition-transform group-hover:scale-y-110" />
        {/* Red Bar (Tall) */}
        <div className="w-1.5 h-7.5 bg-[#dc2626] rounded-t-[1.5px] transition-transform group-hover:scale-y-110" />
      </div>

      <div className="flex flex-col">
        <div className="flex items-baseline gap-1.5">
          <span className="font-extrabold tracking-tight text-xl text-[#2563eb] dark:text-[#38bdf8] font-sans">
            CODEFORCES
          </span>
          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-mono">
            AAST ASWAN
          </span>
        </div>
        {showSubtitle && (
          <span className="text-[10px] text-gray-500 dark:text-gray-400 font-medium -mt-1 tracking-wide">
            ICPC Competitive Programming Community
          </span>
        )}
      </div>
    </Link>
  );
}

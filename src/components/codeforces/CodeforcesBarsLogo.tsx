// src/components/codeforces/CodeforcesBarsLogo.tsx
import Link from "next/link";
import { CommunityMark } from "@/components/codeforces/CommunityMark";
import { COMMUNITY } from "@/config/community";

/** The logo, the name and the motto at the top of every page. */
export function CodeforcesBarsLogo() {
  return (
    <Link href="/" className="cf-nav-tab inline-flex select-none items-center gap-3 sm:gap-3.5">
      <CommunityMark size={50} />
      <span className="flex flex-col justify-center leading-none">
        <span className="font-mono text-base font-black uppercase tracking-tight text-sky-700 dark:text-sky-400 sm:text-lg md:text-[21px]">
          {COMMUNITY.fullName}
        </span>
        <span className="mt-1 font-mono text-[11px] font-bold tracking-tight text-red-600 dark:text-red-400 sm:text-xs md:text-[13px] winter:text-red-700 arctic:font-semibold arctic:text-cyan-100/80">
          {COMMUNITY.motto}
        </span>
      </span>
    </Link>
  );
}

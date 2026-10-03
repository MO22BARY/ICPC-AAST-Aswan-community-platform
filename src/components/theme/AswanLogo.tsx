// src/components/theme/AswanLogo.tsx
import Link from "next/link";
import Image from "next/image";

export function AswanLogo({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <Link href="/" className="inline-flex items-center gap-3 group" title="ICPC AAST Aswan Community">
      <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-sky-500/30 bg-slate-900/90 p-1 shadow-md shadow-sky-950/40 transition-all duration-200 group-hover:scale-105 group-hover:border-sky-400">
        <Image
          src="/images/aswan-badge.png"
          alt="ICPC AAST Aswan emblem"
          fill
          sizes="44px"
          className="object-contain p-0.5"
        />
      </div>
      <div className="flex items-end gap-1 shrink-0 h-7 pb-0.5">
        <div className="w-1.5 h-3 bg-[#f59e0b] rounded-t-[1.5px]" />
        <div className="w-1.5 h-4.5 bg-[#2563eb] rounded-t-[1.5px]" />
        <div className="w-1.5 h-6 bg-[#dc2626] rounded-t-[1.5px]" />
      </div>
      <div className="flex flex-col">
        <span className="text-base font-extrabold tracking-tight text-white group-hover:text-sky-400 transition-colors">
          CODEFORCES <span className="text-sky-400">AAST</span>
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-amber-400/90 -mt-1 font-mono">
          Aswan Community
        </span>
      </div>
    </Link>
  );
}

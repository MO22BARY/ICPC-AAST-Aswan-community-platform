// src/components/theme/AswanLogo.tsx
import Link from "next/link";
import Image from "next/image";

export function AswanLogo({ className = "h-16 w-16" }: { className?: string }) {
  return (
    <Link href="/" className="inline-block relative group" title="ICPC AAST Aswan Community">
      <div className="relative flex flex-col items-center">
        {/* We can use the cropped badge image or the vector logo */}
        <div className="relative w-16 h-20 sm:w-20 sm:h-24 bg-[#fbf6ec] shadow-md border-x border-b border-[#c29e6c] rounded-b-md flex flex-col items-center justify-center p-1">
          {/* Circular emblem */}
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-[#8a5b2e] bg-[#fdfbf6] flex flex-col items-center justify-center relative p-1 shadow-inner">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              {/* Circular text path or ring */}
              <circle cx="50" cy="50" r="44" stroke="#8a5b2e" strokeWidth="1.5" fill="none" strokeDasharray="3 2" />
              {/* Pillars */}
              <rect x="22" y="32" width="4" height="28" fill="#8a5b2e" />
              <rect x="74" y="32" width="4" height="28" fill="#8a5b2e" />
              {/* Felucca */}
              <path d="M50 20C50 20 38 40 38 60C45 59 55 58 55 58V20Z" fill="#ede2cf" stroke="#5a3920" strokeWidth="1" />
              <path d="M50 20C50 20 62 38 62 58C55 59 50 58 50 58V20Z" fill="#f8f1e6" stroke="#5a3920" strokeWidth="1" />
              <text x="50" y="47" textAnchor="middle" fontSize="11" fontWeight="bold" fontFamily="monospace" fill="#144b5c">&lt;/&gt;</text>
              <path d="M34 60C34 60 42 70 50 70C58 70 66 60 66 60L62 65C58 71 52 73 50 73C48 73 42 71 38 65L34 60Z" fill="#4c2c16" />
              {/* Wave */}
              <path d="M26 72C32 70 38 74 44 72C50 70 56 74 62 72C68 70 74 74 80 72" stroke="#5294a7" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            </svg>
            <span className="text-[7px] font-bold text-[#623c1b] tracking-tighter uppercase font-serif mt-0.5">
              AAST ASWAN
            </span>
          </div>
          {/* Ankh symbol at the base */}
          <div className="mt-0.5 text-[#8a5b2e] text-[9px] font-bold">☥</div>
        </div>
      </div>
    </Link>
  );
}

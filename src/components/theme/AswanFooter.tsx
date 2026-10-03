// src/components/theme/AswanFooter.tsx
import Link from "next/link";
import { Trophy, Code2, Terminal, ExternalLink, ShieldCheck, Heart } from "lucide-react";
import { AswanLogo } from "./AswanLogo";

export function AswanFooter() {
  return (
    <footer id="contact" className="relative mt-24 border-t border-slate-800/80 bg-slate-950/90 text-slate-400">
      {/* Subtle top glow line */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-500/40 to-transparent" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand info */}
          <div className="md:col-span-5 space-y-4">
            <AswanLogo />
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm mt-3">
              The premier competitive programming community at AASTMT Aswan Campus.
              Nurturing algorithmic excellence, data structures, and ICPC World Finals contenders on the Nile.
            </p>
            <div className="flex items-center gap-3 pt-2 text-xs text-slate-500">
              <span className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-400 font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live Sync Active
              </span>
              <span>Codeforces Tracked</span>
            </div>
          </div>

          {/* Quick Navigation */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-200">
              Platform Navigation
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/" className="hover:text-sky-400 transition-colors">
                  Home Overview
                </Link>
              </li>
              <li>
                <Link href="/scoreboard" className="hover:text-amber-400 transition-colors flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" /> Community Scoreboard
                </Link>
              </li>
              <li>
                <Link href="/#about" className="hover:text-sky-400 transition-colors">
                  Felucca Community Story
                </Link>
              </li>
              <li>
                <Link href="/#pillars" className="hover:text-sky-400 transition-colors">
                  Training Methodology
                </Link>
              </li>
              <li>
                <Link href="/#events" className="hover:text-sky-400 transition-colors">
                  Contests & Workshops
                </Link>
              </li>
            </ul>
          </div>

          {/* External Links & ICPC Resources */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-200">
              Contest Hubs & Social
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="https://codeforces.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-sky-400 transition-colors flex items-center gap-1"
                >
                  <Code2 className="h-3.5 w-3.5 text-sky-400" /> Codeforces Official <ExternalLink className="h-3 w-3 ml-0.5 opacity-60" />
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/MO22BARY/ICPC-AAST-Aswan-community-platform"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-slate-200 transition-colors flex items-center gap-1"
                >
                  <Terminal className="h-3.5 w-3.5" /> Open Source Repository <ExternalLink className="h-3 w-3 ml-0.5 opacity-60" />
                </a>
              </li>
              <li>
                <span className="text-xs text-slate-500">
                  Arab Academy for Science, Technology and Maritime Transport — Aswan Campus, Upper Egypt
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            © {new Date().getFullYear()} ICPC AAST Aswan Community. Built with pride on the banks of the Nile.
          </div>
          <div className="flex items-center gap-1">
            Engineered for Competitive Programmers
          </div>
        </div>
      </div>
    </footer>
  );
}

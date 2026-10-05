// src/components/home/LandingPageView.tsx
"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { AswanNavbar } from "@/components/theme/AswanNavbar";
import { AswanFooter } from "@/components/theme/AswanFooter";
import {
  Trophy,
  Code2,
  Users,
  Sparkles,
  ArrowRight,
  Terminal,
  CheckCircle2,
  Calendar,
  Zap,
  BookOpen,
} from "lucide-react";

export function LandingPageView() {
  const { data: session } = useSession();

  const dashboardHref =
    session?.user?.role === "ADMIN" ? "/admin" : "/trainee";

  return (
    <div className="min-h-screen flex flex-col bg-[#090d16] text-slate-100 font-sans selection:bg-sky-500/30 selection:text-white">
      {/* Global Navigation */}
      <AswanNavbar />

      <main className="flex-1">
        {/* ========================================================
         * 1. HERO SECTION (HIGH IMPACT, CLEAN & DIRECT)
         * ======================================================== */}
        <section className="relative overflow-hidden pt-12 pb-20 sm:pt-20 sm:pb-28">
          {/* Subtle Cyber-Nile Background Glows */}
          <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[450px] w-[700px] rounded-full bg-gradient-to-tr from-sky-600/20 via-teal-500/15 to-transparent blur-[120px]" />
            <div className="absolute top-1/3 right-10 h-[300px] w-[300px] rounded-full bg-amber-500/10 blur-[100px]" />
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center space-y-6">
              {/* Category Kicker (Zero-Pill discipline: unboxed text with dot) */}
              <div className="flex items-center justify-center gap-2 text-xs font-mono tracking-widest uppercase text-sky-400">
                <span>ICPC AAST Aswan</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Official Community Platform</span>
              </div>

              {/* Primary Headline */}
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.15]">
                Master Algorithmic Problem Solving on the{" "}
                <span className="bg-gradient-to-r from-sky-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
                  Nile
                </span>
              </h1>

              {/* Subheading */}
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-2xl mx-auto">
                The competitive programming home for AASTMT Aswan engineers.
                Join structured training squads, solve weekly Codeforces problem sheets,
                and climb the community XP leaderboard.
              </p>

              {/* Call-to-action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
                <Link
                  href="/scoreboard"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 hover:-translate-y-0.5 transition-all"
                >
                  <Trophy className="w-4 h-4 text-slate-950" />
                  <span>View Scoreboard</span>
                </Link>

                {!session?.user ? (
                  <Link
                    href="/register"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 font-bold text-sm hover:-translate-y-0.5 transition-all"
                  >
                    <span>Join Community</span>
                    <ArrowRight className="w-4 h-4 text-sky-400" />
                  </Link>
                ) : (
                  <Link
                    href={dashboardHref}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 font-bold text-sm hover:-translate-y-0.5 transition-all"
                  >
                    <span>Go to Dashboard</span>
                    <ArrowRight className="w-4 h-4 text-sky-400" />
                  </Link>
                )}
              </div>

              {/* Typographic Core Metrics (Anti-AI Slop: clean text with dividers) */}
              <div className="pt-8 border-t border-slate-800/80 grid grid-cols-3 gap-4 max-w-lg mx-auto text-center font-mono">
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-white">3</div>
                  <div className="text-[11px] text-slate-400 uppercase tracking-wider mt-0.5">Training Squads</div>
                </div>
                <div className="border-x border-slate-800/80">
                  <div className="text-xl sm:text-2xl font-extrabold text-sky-400">Weekly</div>
                  <div className="text-[11px] text-slate-400 uppercase tracking-wider mt-0.5">Problem Sheets</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-amber-400">100%</div>
                  <div className="text-[11px] text-slate-400 uppercase tracking-wider mt-0.5">XP Ranked</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
         * 2. ABOUT THE COMMUNITY (#about)
         * ======================================================== */}
        <section id="about" className="py-16 border-t border-slate-800/80 bg-slate-950/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
              <div className="space-y-4">
                <div className="text-xs font-mono text-amber-400 uppercase tracking-wider">
                  About Our Community
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
                  Preparing Contenders for ECPC, ACPC & Beyond
                </h2>
                <p className="text-sm text-slate-400 leading-relaxed">
                  ICPC AAST Aswan is a student-led competitive programming initiative at the
                  Arab Academy for Science, Technology and Maritime Transport. We cultivate
                  algorithmic intuition, mathematical rigor, and high-speed problem-solving skills
                  in an encouraging, peer-driven environment.
                </p>
                <div className="space-y-2.5 pt-2 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>In-person computer lab training sessions on Aswan campus</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Curated problem sheets from Codeforces and international contests</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Direct mentor guidance and editorial walkthroughs</span>
                  </div>
                </div>
              </div>

              {/* Glass Card: Philosophy */}
              <div className="p-6 rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-md space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                    <Terminal className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Our Training Methodology</h3>
                    <p className="text-xs text-slate-400">Consistency over intensity</p>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Rather than sporadic cramming, we champion weekly incremental mastery.
                  Trainees progress step-by-step through foundational programming, essential
                  data structures, and advanced graph algorithms while earning XP for verified
                  accepted submissions.
                </p>
                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-mono text-slate-500">
                  <span>AASTMT Aswan Campus</span>
                  <span className="text-sky-400">C++ / Codeforces</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
         * 3. TRAINING SQUADS & TRACKS (#pillars)
         * ======================================================== */}
        <section id="pillars" className="py-16 border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <div className="text-xs font-mono text-sky-400 uppercase tracking-wider">
                Structured Roadmaps
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Three Distinct Training Tracks
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Join the squad tailored to your algorithmic readiness.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Squad 1: Beginners */}
              <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-emerald-500/40 hover:-translate-y-0.5 transition-all space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                      <Code2 className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs text-emerald-400 font-semibold">Room 101</span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Beginners (Level 0)</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      C++ syntax, data types, conditionals, loops, 1D/2D arrays, strings, and basic math.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1 font-mono">
                  <div>• Problem Ratings: 800–1000</div>
                  <div>• Focus: Problem formulation & basic logic</div>
                </div>
              </div>

              {/* Squad 2: Accelerated */}
              <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-amber-500/40 hover:-translate-y-0.5 transition-all space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <Zap className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs text-amber-400 font-semibold">Room 102</span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Accelerated (Level 0.5)</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      STL vectors, sets, maps, pairs, frequency arrays, prefix sums, and two-pointer techniques.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1 font-mono">
                  <div>• Problem Ratings: 1000–1200</div>
                  <div>• Focus: Data structures & complexity</div>
                </div>
              </div>

              {/* Squad 3: Intermediate */}
              <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/50 hover:border-sky-500/40 hover:-translate-y-0.5 transition-all space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs text-sky-400 font-semibold">Room 201</span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Intermediate (Level 1)</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Binary search on answer, number theory, prime factorization, graph BFS/DFS, and recursion.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1 font-mono">
                  <div>• Problem Ratings: 1200–1500+</div>
                  <div>• Focus: Contest speed & algorithmic depth</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
         * 4. HOW IT WORKS & EVENTS (#events)
         * ======================================================== */}
        <section id="events" className="py-16 border-t border-slate-800/80 bg-slate-950/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <div className="text-xs font-mono text-amber-400 uppercase tracking-wider">
                Community Routine
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                How Our Training Works
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Simple, transparent, and geared toward measurable progress.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl border border-slate-800/80 bg-slate-900/40 space-y-3">
                <div className="text-2xl font-mono font-extrabold text-sky-400">01</div>
                <h3 className="text-base font-bold text-white">Join Your Squad</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Sign up with your university email and link your active Codeforces handle.
                  Get assigned to the training lab that matches your level.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-slate-800/80 bg-slate-900/40 space-y-3">
                <div className="text-2xl font-mono font-extrabold text-amber-400">02</div>
                <h3 className="text-base font-bold text-white">Solve Weekly Sheets</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Tackle weekly problem sheets handpicked by community coaches. Submit code on
                  Codeforces and verify your solutions.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-slate-800/80 bg-slate-900/40 space-y-3">
                <div className="text-2xl font-mono font-extrabold text-emerald-400">03</div>
                <h3 className="text-base font-bold text-white">Earn XP & Stand Out</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Earn XP for solved problems, lab attendance, and contest participation.
                  Climb the official community scoreboard and qualify for ICPC team selection.
                </p>
              </div>
            </div>

            {/* Scoreboard Preview Box */}
            <div className="p-6 sm:p-8 rounded-2xl border border-amber-500/20 bg-gradient-to-b from-amber-500/5 to-transparent flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="space-y-1 text-center sm:text-left">
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center justify-center sm:justify-start gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <span>Check Community Standings</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Standings are calculated strictly by XP earned across all activities.
                </p>
              </div>

              <Link
                href="/scoreboard"
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all shrink-0"
              >
                <span>Open Scoreboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* ========================================================
         * 5. FINAL CALL TO ACTION
         * ======================================================== */}
        <section className="py-20 border-t border-slate-800/80 text-center">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Ready to Train with ICPC AAST Aswan?
            </h2>
            <p className="text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
              Whether you are writing your first lines of C++ or optimizing graph algorithms for contest day,
              there is a place for you in our community.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              {!session?.user ? (
                <>
                  <Link
                    href="/register"
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 hover:brightness-110 text-white font-bold text-sm shadow-lg shadow-sky-500/20 transition-all"
                  >
                    Join the Community
                  </Link>
                  <Link
                    href="/login"
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80 font-bold text-sm transition-all"
                  >
                    Sign In
                  </Link>
                </>
              ) : (
                <Link
                  href={dashboardHref}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 hover:brightness-110 text-white font-bold text-sm shadow-lg shadow-sky-500/20 transition-all"
                >
                  Open Your Dashboard
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Global Footer */}
      <AswanFooter />
    </div>
  );
}

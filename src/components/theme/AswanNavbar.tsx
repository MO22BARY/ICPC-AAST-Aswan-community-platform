// src/components/theme/AswanNavbar.tsx
"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { AswanLogo } from "./AswanLogo";
import { useState } from "react";
import { Menu, X, Trophy, Flame, Sparkles } from "lucide-react";

export function AswanNavbar() {
  const { data: session } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const destination = session?.user
    ? session.user.role === "ADMIN"
      ? "/admin"
      : session.user.role === "MENTOR"
      ? "/mentor"
      : "/trainee"
    : "/register";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between">
          {/* Logo Brand Emblem */}
          <div className="flex-shrink-0">
            <AswanLogo />
          </div>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-2">
            <Link
              href="/"
              className="px-3 py-2 text-xs lg:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/60 rounded-lg transition-all"
            >
              Home
            </Link>
            <Link
              href="/#about"
              className="px-3 py-2 text-xs lg:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/60 rounded-lg transition-all"
            >
              About
            </Link>
            <Link
              href="/#pillars"
              className="px-3 py-2 text-xs lg:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/60 rounded-lg transition-all"
            >
              Pillars
            </Link>
            <Link
              href="/#events"
              className="px-3 py-2 text-xs lg:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/60 rounded-lg transition-all"
            >
              Events
            </Link>
            <Link
              href="/scoreboard"
              className="group flex items-center gap-1.5 px-3 py-2 text-xs lg:text-sm font-medium text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-all"
            >
              <Trophy className="h-4 w-4 text-amber-400 group-hover:scale-110 transition-transform" />
              Scoreboard
              <span className="ml-1 rounded-full bg-amber-400/20 px-1.5 py-0.2 text-[10px] font-bold text-amber-300">
                LIVE
              </span>
            </Link>
          </nav>

          {/* Right Action: Join Community / Login */}
          <div className="hidden md:flex items-center space-x-3">
            {!session?.user ? (
              <>
                <Link
                  href="/login"
                  className="px-3 py-2 text-xs lg:text-sm font-medium text-slate-300 hover:text-white transition-colors"
                >
                  Sign In
                </Link>
                <Link href="/register">
                  <Button className="relative group overflow-hidden rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 px-5 py-2.5 text-xs lg:text-sm font-bold text-white shadow-lg shadow-sky-500/20 hover:shadow-sky-500/35 hover:brightness-110 transition-all">
                    <span className="relative z-10 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Join Community
                    </span>
                  </Button>
                </Link>
              </>
            ) : (
              <Link href={destination}>
                <Button className="rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 px-5 py-2.5 text-xs lg:text-sm font-bold text-white shadow-lg shadow-sky-500/20 hover:brightness-110 transition-all">
                  Go to Dashboard
                </Button>
              </Link>
            )}
          </div>

          {/* Mobile hamburger button */}
          <div className="flex md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="text-slate-300 hover:text-white p-2 rounded-lg hover:bg-slate-800/60"
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div id="mobile-navigation" className="md:hidden border-b border-slate-800 bg-slate-950/95 backdrop-blur-2xl px-4 pt-3 pb-6 space-y-2">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-900 rounded-lg"
          >
            Home
          </Link>
          <Link
            href="/#about"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-900 rounded-lg"
          >
            About Us
          </Link>
          <Link
            href="/#pillars"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-900 rounded-lg"
          >
            Four Pillars
          </Link>
          <Link
            href="/#events"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-900 rounded-lg"
          >
            Events
          </Link>
          <Link
            href="/scoreboard"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between px-3 py-2 text-sm font-semibold text-amber-400 hover:bg-amber-500/10 rounded-lg"
          >
            <span className="flex items-center gap-2">
              <Trophy className="h-4 w-4" /> Scoreboard
            </span>
            <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              LIVE
            </span>
          </Link>
          <div className="pt-3 border-t border-slate-800/80 flex flex-col gap-2">
            {!session?.user ? (
              <>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button className="w-full bg-gradient-to-r from-sky-500 to-teal-500 text-white font-bold">
                    Join Community
                  </Button>
                </Link>
              </>
            ) : (
              <Link href={destination} onClick={() => setMobileMenuOpen(false)}>
                <Button className="w-full bg-sky-500 text-white font-bold">Go to Dashboard</Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

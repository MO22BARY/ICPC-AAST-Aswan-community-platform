// src/components/theme/AswanNavbar.tsx
"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { AswanLogo } from "./AswanLogo";
import { useState } from "react";
import { Menu, X } from "lucide-react";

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
    <header className="relative z-40 bg-[#fbf8f2]/95 backdrop-blur-md border-b border-[#e2d5be] shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-24 items-center justify-between">
          {/* Hanging Emblem Badge */}
          <div className="flex-shrink-0 -mt-2">
            <AswanLogo />
          </div>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center space-x-6 lg:space-x-8">
            <Link
              href="/"
              className="text-xs lg:text-sm font-bold uppercase tracking-wider text-[#4a321f] hover:text-[#184e60] transition-colors"
            >
              Home
            </Link>
            <Link
              href="/#about"
              className="text-xs lg:text-sm font-bold uppercase tracking-wider text-[#4a321f] hover:text-[#184e60] transition-colors"
            >
              About Us
            </Link>
            <Link
              href="/#events"
              className="text-xs lg:text-sm font-bold uppercase tracking-wider text-[#4a321f] hover:text-[#184e60] transition-colors"
            >
              Events
            </Link>
            <Link
              href="/#teams"
              className="text-xs lg:text-sm font-bold uppercase tracking-wider text-[#4a321f] hover:text-[#184e60] transition-colors"
            >
              Teams
            </Link>
            <Link
              href="/scoreboard"
              className="text-xs lg:text-sm font-bold uppercase tracking-wider text-[#4a321f] hover:text-[#184e60] transition-colors"
            >
              Scoreboard
            </Link>
            <Link
              href="/#events"
              className="text-xs lg:text-sm font-bold uppercase tracking-wider text-[#4a321f] hover:text-[#184e60] transition-colors"
            >
              Resources
            </Link>
            <Link
              href="/#contact"
              className="text-xs lg:text-sm font-bold uppercase tracking-wider text-[#4a321f] hover:text-[#184e60] transition-colors"
            >
              Contact
            </Link>
          </nav>

          {/* Right Action: Join Community / Login */}
          <div className="hidden md:flex items-center space-x-3">
            {!session?.user ? (
              <>
                <Link
                  href="/login"
                  className="text-xs lg:text-sm font-bold uppercase tracking-wider text-[#184e60] hover:text-[#113a48] px-2 py-1"
                >
                  Sign In
                </Link>
                <Link href="/register">
                  <Button className="bg-[#184e60] hover:bg-[#123e4d] text-white font-bold uppercase tracking-wider text-xs lg:text-sm px-5 py-2.5 rounded shadow-sm">
                    Join Community
                  </Button>
                </Link>
              </>
            ) : (
              <Link href={destination}>
                <Button className="bg-[#184e60] hover:bg-[#123e4d] text-white font-bold uppercase tracking-wider text-xs lg:text-sm px-5 py-2.5 rounded shadow-sm">
                  Go to Dashboard
                </Button>
              </Link>
            )}
          </div>

          {/* Mobile hamburger button */}
          <div className="flex md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="text-[#4a321f] hover:text-[#184e60] p-2"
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
        <div id="mobile-navigation" className="md:hidden bg-[#fbf8f2] border-b border-[#e2d5be] px-4 pt-2 pb-6 space-y-3">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-[#4a321f] py-1"
          >
            Home
          </Link>
          <Link
            href="/#about"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-[#4a321f] py-1"
          >
            About Us
          </Link>
          <Link
            href="/#events"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-[#4a321f] py-1"
          >
            Events
          </Link>
          <Link
            href="/#teams"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-[#4a321f] py-1"
          >
            Teams
          </Link>
          <Link
            href="/scoreboard"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-[#4a321f] py-1"
          >
            Scoreboard
          </Link>
          <Link
            href="/#events"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-1 text-sm font-bold uppercase tracking-wider text-[#4a321f]"
          >
            Resources
          </Link>
          <Link
            href="/#contact"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-[#4a321f] py-1"
          >
            Contact
          </Link>
          <div className="pt-2 border-t border-[#e2d5be] flex flex-col gap-2">
            {!session?.user ? (
              <>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full text-[#184e60] border-[#184e60]">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button className="w-full bg-[#184e60] text-white">Join Community</Button>
                </Link>
              </>
            ) : (
              <Link href={destination} onClick={() => setMobileMenuOpen(false)}>
                <Button className="w-full bg-[#184e60] text-white">Go to Dashboard</Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

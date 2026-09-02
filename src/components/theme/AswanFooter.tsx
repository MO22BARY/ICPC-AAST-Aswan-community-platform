// src/components/theme/AswanFooter.tsx
import Link from "next/link";
import { AnkhIcon } from "./AnkhIcon";
import { NubianPattern } from "./NubianPattern";

export function AswanFooter() {
  return (
    <footer id="contact" className="relative bg-[#f6efe1] text-[#4a321f] mt-16 pt-6 pb-12 border-t border-[#e2d5be]">
      {/* Top Nubian geometric border */}
      <NubianPattern className="w-full mb-8" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center text-center md:text-left">
          {/* Column 1: Navigation Links */}
          <div className="space-y-2">
            <Link href="/" className="block text-xs uppercase font-bold tracking-widest hover:text-[#184e60] transition-colors">
              Home
            </Link>
            <Link href="/#about" className="block text-xs uppercase font-bold tracking-widest hover:text-[#184e60] transition-colors">
              About Us
            </Link>
            <Link href="/#teams" className="block text-xs uppercase font-bold tracking-widest hover:text-[#184e60] transition-colors">
              Teams
            </Link>
            <Link href="/scoreboard" className="block text-xs uppercase font-bold tracking-widest hover:text-[#184e60] transition-colors">
              Scoreboard
            </Link>
            <Link href="/#contact" className="block text-xs uppercase font-bold tracking-widest hover:text-[#184e60] transition-colors">
              Contact
            </Link>
          </div>

          {/* Column 2: Center Ankh Symbol Motif */}
          <div className="flex flex-col items-center justify-center">
            <AnkhIcon className="h-16 w-16 text-[#6b4526] hover:scale-105 transition-transform drop-shadow-sm" />
            <p className="mt-2 text-[11px] uppercase tracking-widest text-[#855e3c] font-serif font-bold">
              ICPC AAST ASWAN
            </p>
          </div>

          {/* Column 3: Join Us & Social Media */}
          <div className="space-y-3 md:text-right">
            <p className="text-xs uppercase font-bold tracking-widest text-[#3b2718]">
              Join Us
            </p>
            <div className="flex items-center justify-center md:justify-end space-x-4">
              {/* GitHub */}
              <a
                href="https://github.com/MO22BARY/ICPC-AAST-Aswan-community-platform"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#4a321f] hover:text-[#184e60] transition-colors"
                title="GitHub"
              >
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
              </a>
              {/* LinkedIn */}
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#4a321f] hover:text-[#184e60] transition-colors"
                title="LinkedIn"
              >
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
              </a>
              {/* Facebook */}
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#4a321f] hover:text-[#184e60] transition-colors"
                title="Facebook"
              >
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#e5d8c3] text-center text-[11px] text-[#855e3c]">
          © {new Date().getFullYear()} ICPC AAST Aswan Community. Built on the banks of the Nile for Competitive Programmers.
        </div>
      </div>
    </footer>
  );
}

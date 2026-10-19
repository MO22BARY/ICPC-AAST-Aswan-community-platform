// src/components/layout/cf-page.tsx
"use client";

import { type ReactNode } from "react";
import { useCFTheme } from "@/context/CodeforcesThemeContext";
import { CodeforcesNavbar } from "@/components/codeforces/CodeforcesNavbar";
import { type NavTab } from "@/types";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";

export interface CfPageProps {
  activeTab: NavTab;
  onTabChange?: (tab: NavTab) => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  children: ReactNode;
  mainClassName?: string;
}

/** Themed Codeforces page chrome: background root, navbar, 1240px main, footer. */
export function CfPage({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  children,
  mainClassName,
}: CfPageProps) {
  const { theme } = useCFTheme();

  return (
    <div
      className={`flex min-h-screen flex-col font-sans transition-colors duration-300 ease-in-out ${
        theme === "classic" ? "bg-[#f5f5f5] text-[#222222]" : "bg-[#0d0e12] text-zinc-100"
      }`}
    >
      <CodeforcesNavbar
        activeTab={activeTab}
        onTabChange={onTabChange}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
      />

      <main className={`mx-auto w-full max-w-[1240px] flex-1 px-3 py-4 sm:px-4 sm:py-6 ${mainClassName ?? ""}`}>
        {children}
      </main>

      <CodeforcesFooter />
    </div>
  );
}

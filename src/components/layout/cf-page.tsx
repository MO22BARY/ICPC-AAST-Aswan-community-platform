// src/components/layout/cf-page.tsx
"use client";

import { type ReactNode } from "react";
import { CodeforcesNavbar } from "@/components/codeforces/CodeforcesNavbar";
import { type NavTab } from "@/types";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";

export interface CfPageProps {
  activeTab: NavTab;
  onTabChange?: (tab: NavTab) => void;
  children: ReactNode;
  mainClassName?: string;
}

/** Themed Codeforces page chrome: background root, navbar, 1240px main, footer. */
export function CfPage({
  activeTab,
  onTabChange,
  children,
  mainClassName,
}: CfPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground transition-colors duration-300 ease-in-out">
      <CodeforcesNavbar activeTab={activeTab} onTabChange={onTabChange} />

      <main className={`mx-auto w-full max-w-[1240px] flex-1 px-3 py-4 sm:px-4 sm:py-6 ${mainClassName ?? ""}`}>
        {children}
      </main>

      <CodeforcesFooter />
    </div>
  );
}

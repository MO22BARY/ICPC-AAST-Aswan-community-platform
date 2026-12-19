// src/components/layout/cf-page.tsx
"use client";

import { type ReactNode } from "react";
import { CodeforcesNavbar } from "@/components/codeforces/CodeforcesNavbar";
import { type NavTab } from "@/types";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";
import { MobilePanelsProvider } from "@/components/layout/mobile-panels";

export interface CfPageProps {
  activeTab?: NavTab;
  onTabChange?: (tab: NavTab) => void;
  children: ReactNode;
  mainClassName?: string;
  /** True only on the page that renders a sidebar — it owns the three dots. */
  hasSidebar?: boolean;
}

/** Themed Codeforces page chrome: background root, navbar, 1240px main, footer. */
export function CfPage({
  activeTab,
  onTabChange,
  children,
  mainClassName,
  hasSidebar = false,
}: CfPageProps) {
  return (
    <MobilePanelsProvider hasSidebar={hasSidebar}>
      <div className="flex min-h-screen flex-col bg-background font-sans text-foreground transition-colors duration-300 ease-in-out">
        <CodeforcesNavbar activeTab={activeTab} onTabChange={onTabChange} />

        <main className={`mx-auto w-full max-w-[1240px] flex-1 px-3 py-4 sm:px-4 sm:py-6 ${mainClassName ?? ""}`}>
          {children}
        </main>

        <CodeforcesFooter />
      </div>
    </MobilePanelsProvider>
  );
}

// src/components/scoreboard/PublicScoreboardClient.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CodeforcesNavbar, NavTab } from "@/components/codeforces/CodeforcesNavbar";
import { CodeforcesSidebar } from "@/components/codeforces/CodeforcesSidebar";
import { CodeforcesFooter } from "@/components/codeforces/CodeforcesFooter";
import { MasterScoreboard } from "@/components/master-plan/MasterScoreboard";
import { TraineeMasterRecord, MasterXpTransaction } from "@/lib/master-plan-data";
import { useCFTheme } from "@/context/CodeforcesThemeContext";

interface PublicScoreboardClientProps {
  trainees: TraineeMasterRecord[];
  transactions: MasterXpTransaction[];
}

export function PublicScoreboardClient({
  trainees,
  transactions,
}: PublicScoreboardClientProps) {
  const router = useRouter();
  const [activeTab] = useState<NavTab>("SCOREBOARD");
  const [searchQuery, setSearchQuery] = useState("");
  const { theme } = useCFTheme();

  const handleTabChange = (tab: NavTab) => {
    if (tab === "HOME") {
      router.push("/");
    } else if (tab === "SCOREBOARD") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (tab === "COMMUNITY_SETTINGS") {
      router.push("/admin");
    } else if (tab === "MY_DASHBOARD") {
      router.push("/trainee");
    } else if (tab === "SETTINGS") {
      router.push("/settings");
    } else {
      router.push(`/?tab=${tab.toLowerCase()}`);
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ease-in-out ${
        theme === "classic"
          ? "bg-[#f5f5f5] text-[#222222]"
          : "bg-[#0d0e12] text-zinc-100"
      }`}
    >
      {/* Codeforces Header Navigation */}
      <CodeforcesNavbar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Main 2-Column Codeforces Container */}
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-3 sm:px-4 py-4 sm:py-6">
        <div className="flex flex-col lg:flex-row gap-5">
          {/* Left / Center Stream (approx 75% width on desktop) */}
          <section className="flex-1 min-w-0">
            <MasterScoreboard
              trainees={trainees}
              transactions={transactions}
            />
          </section>

          {/* Right Sidebar (.roundbox widgets, approx 25% width on desktop) */}
          <aside className="w-full lg:w-[280px] xl:w-[310px] shrink-0">
            <CodeforcesSidebar
              onNavigateTab={(tab) => {
                if (tab === "HOME") {
                  router.push("/");
                } else if (tab === "SCOREBOARD") {
                  window.scrollTo({ top: 0, behavior: "smooth" });
                } else {
                  router.push(`/?tab=${tab.toLowerCase()}`);
                }
              }}
            />
          </aside>
        </div>
      </main>

      {/* Codeforces Authentic Footer */}
      <CodeforcesFooter />
    </div>
  );
}

// src/components/scoreboard/PublicScoreboardClient.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { type NavTab } from "@/types";
import { CodeforcesSidebar } from "@/components/codeforces/CodeforcesSidebar";
import { MasterScoreboard } from "@/components/master-plan/MasterScoreboard";
import { TraineeMasterRecord, MasterXpTransaction } from "@/lib/master-plan-data";
import { CfPage } from "@/components/layout/cf-page";
import { CfTwoColumn } from "@/components/layout/cf-two-column";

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
    <CfPage
      activeTab={activeTab}
      onTabChange={handleTabChange}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <CfTwoColumn
        main={<MasterScoreboard trainees={trainees} transactions={transactions} />}
        sidebar={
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
        }
      />
    </CfPage>
  );
}

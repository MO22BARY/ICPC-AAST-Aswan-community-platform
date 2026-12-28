// src/components/dashboard/TraineeDashboardClient.tsx
"use client";

import { useSearchParams } from "next/navigation";
import { BookOpen, Coins, FileSpreadsheet, Flame } from "lucide-react";
import { ConsistencyHeatmap } from "@/components/dashboard/ConsistencyHeatmap";
import { XpHistory } from "@/components/dashboard/XpHistory";
import { type RecentSolveItem } from "@/types";
import { LearningHubCard } from "@/components/master-plan/LearningHubCard";
import { WorkspaceTasksView } from "@/components/workspace/WorkspaceTasksView";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";

type DashboardTab = "sheets" | "activity" | "learning" | "xp";

/** A bell notification names the section it opened: /trainee?section=learning. */
function sectionOf(param: string | null): DashboardTab {
  return param === "learning" || param === "activity" || param === "xp" ? param : "sheets";
}

interface TraineeDashboardClientProps {
  userId: string;
  activityByDate: Record<string, number>;
  recentSolves?: RecentSolveItem[];
  currentLevel?: number | null;
  groupName?: string;
}

export function TraineeDashboardClient({
  userId,
  activityByDate,
  recentSolves = [],
  currentLevel = null,
  groupName,
}: TraineeDashboardClientProps) {
  // The address holds the open section, so a notification pressed while this page is already
  // open moves it too, and a reload stays where it was.
  const activeTab = sectionOf(useSearchParams().get("section"));
  const openTab = (tab: DashboardTab) =>
    window.history.replaceState(null, "", tab === "sheets" ? "/trainee" : `/trainee?section=${tab}`);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-zinc-900">
        <SegmentedToggle<DashboardTab>
          ariaLabel="Trainee dashboard sections"
          tone="tinted"
          activeClassName="bg-sky-50 text-sky-700 ring-1 ring-sky-300 dark:bg-sky-950/50 dark:text-cyan-200 dark:ring-cyan-400/45"
          inactiveClassName="bg-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-zinc-800/70 dark:hover:text-white"
          pillClassName="whitespace-nowrap rounded-lg px-2 py-2 sm:px-3.5 text-xs font-bold tracking-tight transition-colors"
          className="min-w-max flex-nowrap gap-1 whitespace-nowrap"
          value={activeTab}
          onChange={openTab}
          options={[
            {
              value: "sheets",
              icon: <FileSpreadsheet className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" />,
              label: <span>Sheets</span>,
            },
            {
              value: "activity",
              icon: <Flame className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />,
              label: <span>Solve activity</span>,
            },
            {
              value: "learning",
              icon: <BookOpen className="h-3.5 w-3.5 text-teal-600 dark:text-teal-300" />,
              label: <span>Materials</span>,
            },
            {
              value: "xp",
              icon: <Coins className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />,
              label: <span>XP</span>,
            },
          ]}
        />
      </div>

      {activeTab === "sheets" && <WorkspaceTasksView hideTitle />}

      {activeTab === "activity" && (
        <ConsistencyHeatmap
          activityByDate={activityByDate}
          recentSolves={recentSolves}
          own
        />
      )}

      {activeTab === "learning" && (
        <LearningHubCard currentLevel={currentLevel} groupName={groupName} />
      )}

      {activeTab === "xp" && (
        <section className="rounded border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
          <h2 className="text-sm font-bold tracking-tight text-gray-900 dark:text-gray-100">Recent XP</h2>
          <XpHistory userId={userId} />
        </section>
      )}
    </div>
  );
}

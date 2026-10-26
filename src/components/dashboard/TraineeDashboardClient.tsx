// src/components/dashboard/TraineeDashboardClient.tsx
"use client";

import { useState } from "react";
import { ConsistencyHeatmap } from "@/components/dashboard/ConsistencyHeatmap";
import { type RecentSolveItem } from "@/types";
import { LearningHubCard } from "@/components/master-plan/LearningHubCard";
import { WorkspaceTasksView } from "@/components/workspace/WorkspaceTasksView";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";

export type DashboardTab = "sheets" | "activity" | "learning";

interface TraineeDashboardClientProps {
  activityByDate: Record<string, number>;
  recentSolves?: RecentSolveItem[];
  initialTab?: DashboardTab;
  currentLevel?: number | null;
  groupName?: string;
}

export function TraineeDashboardClient({
  activityByDate,
  recentSolves = [],
  initialTab = "activity",
  currentLevel = null,
  groupName,
}: TraineeDashboardClientProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto border-b border-gray-200 dark:border-zinc-800">
        <SegmentedToggle<DashboardTab>
          ariaLabel="Trainee dashboard sections"
          tone="tinted"
          activeClassName="bg-gray-200 text-gray-900 dark:bg-zinc-800 dark:text-gray-100"
          inactiveClassName="bg-transparent text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-zinc-800/70 dark:hover:text-gray-100"
          pillClassName="-mb-px whitespace-nowrap rounded-t-md rounded-b-none px-3 py-2 text-xs font-bold uppercase tracking-tight transition-colors"
          className="-mb-px min-w-max flex-nowrap gap-0.5 whitespace-nowrap"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "sheets", label: <span>Sheets</span> },
            { value: "activity", label: <span>Solve activity</span> },
            { value: "learning", label: <span>Materials</span> },
          ]}
        />
      </div>

      {activeTab === "sheets" && <WorkspaceTasksView hideTitle />}

      {activeTab === "activity" && (
        <ConsistencyHeatmap
          activityByDate={activityByDate}
          recentSolves={recentSolves}
        />
      )}

      {activeTab === "learning" && (
        <LearningHubCard currentLevel={currentLevel} groupName={groupName} />
      )}
    </div>
  );
}

// src/components/dashboard/TraineeDashboardClient.tsx
"use client";

import { useState } from "react";
import { ConsistencyHeatmap } from "@/components/dashboard/ConsistencyHeatmap";
import { type RecentSolveItem } from "@/types";
import { LearningHubCard } from "@/components/master-plan/LearningHubCard";
import { WorkspaceTasksView } from "@/components/workspace/WorkspaceTasksView";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { Calendar, BookOpen, ClipboardList } from "lucide-react";

type DashboardTab = "sheets" | "activity" | "learning";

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
          activeClassName="bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
          inactiveClassName="bg-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-zinc-800 dark:hover:text-white"
          pillClassName="rounded-lg px-3 py-2 whitespace-nowrap transition-colors"
          className="min-w-max flex-nowrap gap-1 whitespace-nowrap"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            {
              value: "sheets",
              icon: (
                <ClipboardList className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              ),
              label: <span>My sheets</span>,
            },
            {
              value: "activity",
              icon: <Calendar className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />,
              label: <span>Solve activity</span>,
            },
            {
              value: "learning",
              icon: <BookOpen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />,
              label: <span>Learning hub</span>,
            },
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

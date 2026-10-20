// src/components/dashboard/TraineeDashboardClient.tsx
"use client";

import React, { useState } from "react";
import { ConsistencyHeatmap } from "@/components/dashboard/ConsistencyHeatmap";
import { type RecentSolveItem } from "@/types";
import { LearningHubCard } from "@/components/master-plan/LearningHubCard";
import { WorkspaceTasksView } from "@/components/workspace/WorkspaceTasksView";
import { Calendar, BookOpen, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";

type DashboardTab = "sheets" | "activity" | "learning";

interface TraineeDashboardClientProps {
  ratingSeries?: { date: string; rating: number }[];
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

  const tabClass = (isActive: boolean) =>
    `flex items-center gap-1.5 rounded-none border-b-2 px-4 py-2.5 font-bold text-xs cursor-pointer whitespace-nowrap hover:bg-transparent ${
      isActive
        ? "border-blue-600 bg-white text-blue-700 shadow-2xs font-extrabold dark:bg-zinc-900 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-400"
        : "border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
    }`;

  return (
    <div className="space-y-4">
      {/* Dashboard Sub-Tab Navigation Bar */}
      <div className="border-b border-gray-300 dark:border-zinc-800 flex items-center gap-1 overflow-x-auto text-xs font-bold">
        {/* Tab 1: The trainee's own level sheets (same view as /trainee/roadmap) */}
        <Button onClick={() => setActiveTab("sheets")} variant="ghost" className={tabClass(activeTab === "sheets")}>
          <ClipboardList className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          <span>MY SHEETS</span>
        </Button>

        {/* Tab 2: Solve Activity Heatmap & Streaks */}
        <Button onClick={() => setActiveTab("activity")} variant="ghost" className={tabClass(activeTab === "activity")}>
          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
          <span>SOLVE ACTIVITY</span>
        </Button>

        {/* Tab 3: Learning Hub (Curriculum & Materials) */}
        <Button onClick={() => setActiveTab("learning")} variant="ghost" className={tabClass(activeTab === "learning")}>
          <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
          <span>LEARNING HUB</span>
        </Button>
      </div>

      {/* Tab Panels */}
      {activeTab === "sheets" && <WorkspaceTasksView hideTitle />}

      {activeTab === "activity" && (
        <div className="space-y-4">
          <ConsistencyHeatmap
            activityByDate={activityByDate}
            recentSolves={recentSolves}
          />
        </div>
      )}

      {activeTab === "learning" && (
        <div className="space-y-4">
          <LearningHubCard currentLevel={currentLevel} groupName={groupName} />
        </div>
      )}
    </div>
  );
}

// src/components/dashboard/TraineeDashboardClient.tsx
"use client";

import React, { useState } from "react";
import { ConsistencyHeatmap, RecentSolveItem } from "@/components/dashboard/ConsistencyHeatmap";
import { LearningHubCard } from "@/components/master-plan/LearningHubCard";
import { Calendar, BookOpen } from "lucide-react";

interface TraineeDashboardClientProps {
  ratingSeries?: { date: string; rating: number }[];
  activityByDate: Record<string, number>;
  recentSolves?: RecentSolveItem[];
  initialTab?: "activity" | "learning";
  currentLevel?: number;
  groupName?: string;
}

export function TraineeDashboardClient({
  activityByDate,
  recentSolves = [],
  initialTab = "activity",
  currentLevel = 0,
  groupName,
}: TraineeDashboardClientProps) {
  const [activeTab, setActiveTab] = useState<"activity" | "learning">(initialTab);

  return (
    <div className="space-y-4">
      {/* Dashboard Sub-Tab Navigation Bar */}
      <div className="border-b border-gray-300 dark:border-zinc-800 flex items-center gap-1 overflow-x-auto text-xs font-bold">
        {/* Tab 1: Solve Activity Heatmap & Streaks */}
        <button
          onClick={() => setActiveTab("activity")}
          className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === "activity"
              ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
              : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
          }`}
        >
          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
          <span>SOLVE ACTIVITY</span>
        </button>

        {/* Tab 2: Learning Hub (Curriculum & Materials) */}
        <button
          onClick={() => setActiveTab("learning")}
          className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === "learning"
              ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900 shadow-2xs font-extrabold"
              : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
          <span>LEARNING HUB</span>
        </button>
      </div>

      {/* Tab Panels */}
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

// src/components/dashboard/TraineeDashboardClient.tsx
"use client";

import React, { useState } from "react";
import { ConsistencyHeatmap } from "@/components/dashboard/ConsistencyHeatmap";
import { type RecentSolveItem } from "@/types";
import { LearningHubCard } from "@/components/master-plan/LearningHubCard";
import { Calendar, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TraineeDashboardClientProps {
  ratingSeries?: { date: string; rating: number }[];
  activityByDate: Record<string, number>;
  recentSolves?: RecentSolveItem[];
  initialTab?: "activity" | "learning";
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
  const [activeTab, setActiveTab] = useState<"activity" | "learning">(initialTab);

  return (
    <div className="space-y-4">
      {/* Dashboard Sub-Tab Navigation Bar */}
      <div className="border-b border-gray-300 dark:border-zinc-800 flex items-center gap-1 overflow-x-auto text-xs font-bold">
        {/* Tab 1: Solve Activity Heatmap & Streaks */}
        <Button
          onClick={() => setActiveTab("activity")}
          variant="ghost"
          className={`flex items-center gap-1.5 rounded-none border-b-2 px-4 py-2.5 font-bold text-xs cursor-pointer whitespace-nowrap hover:bg-transparent ${
            activeTab === "activity"
              ? "border-blue-600 bg-white text-blue-700 shadow-2xs font-extrabold dark:bg-zinc-900 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-400"
              : "border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
          }`}
        >
          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
          <span>SOLVE ACTIVITY</span>
        </Button>

        {/* Tab 2: Learning Hub (Curriculum & Materials) */}
        <Button
          onClick={() => setActiveTab("learning")}
          variant="ghost"
          className={`flex items-center gap-1.5 rounded-none border-b-2 px-4 py-2.5 font-bold text-xs cursor-pointer whitespace-nowrap hover:bg-transparent ${
            activeTab === "learning"
              ? "border-blue-600 bg-white text-blue-700 shadow-2xs font-extrabold dark:bg-zinc-900 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-400"
              : "border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
          <span>LEARNING HUB</span>
        </Button>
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

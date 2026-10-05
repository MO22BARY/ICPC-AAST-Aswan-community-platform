// src/components/dashboard/TraineeDashboardClient.tsx
"use client";

import React, { useState } from "react";
import { ConsistencyHeatmap } from "@/components/dashboard/ConsistencyHeatmap";
import { DailyPuzzleCard } from "@/components/master-plan/DailyPuzzleCard";
import { LearningHubCard } from "@/components/master-plan/LearningHubCard";
import { WorkspaceTasksView } from "@/components/workspace/WorkspaceTasksView";
import {
  ListTodo,
  Sparkles,
  Calendar,
  BookOpen,
} from "lucide-react";

interface TraineeDashboardClientProps {
  ratingSeries?: { date: string; rating: number }[];
  activityByDate: Record<string, number>;
  initialTab?: "tasks" | "puzzle" | "activity" | "learning";
}

export function TraineeDashboardClient({
  activityByDate,
  initialTab = "tasks",
}: TraineeDashboardClientProps) {
  const [activeTab, setActiveTab] = useState<"tasks" | "puzzle" | "activity" | "learning">(
    initialTab
  );

  return (
    <div className="space-y-6">
      {/* Dashboard Sub-Tab Navigation Bar */}
      <div className="border-b border-gray-300 dark:border-zinc-800 flex items-center gap-1 overflow-x-auto text-xs font-bold">
        {/* Tab 1: Roadmap & Sheets (Default) */}
        <button
          onClick={() => setActiveTab("tasks")}
          className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === "tasks"
              ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900"
              : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
          }`}
        >
          <ListTodo className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
          <span>ROADMAP &amp; SHEETS</span>
        </button>

        {/* Tab 2: Daily Challenge (XP) */}
        <button
          onClick={() => setActiveTab("puzzle")}
          className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === "puzzle"
              ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900"
              : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>DAILY CHALLENGE (+15 XP)</span>
        </button>

        {/* Tab 3: Solve Activity Heatmap */}
        <button
          onClick={() => setActiveTab("activity")}
          className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === "activity"
              ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900"
              : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
          }`}
        >
          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
          <span>SOLVE ACTIVITY</span>
        </button>

        {/* Tab 4: Learning Hub */}
        <button
          onClick={() => setActiveTab("learning")}
          className={`flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === "learning"
              ? "border-blue-600 text-blue-700 dark:text-sky-400 bg-white dark:bg-zinc-900"
              : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 text-purple-500" />
          <span>LEARNING HUB (MCQ)</span>
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "tasks" && (
        <div className="space-y-4">
          <WorkspaceTasksView initialMode="GLOBAL" hideTitle={true} />
        </div>
      )}

      {activeTab === "puzzle" && (
        <div className="space-y-4">
          <DailyPuzzleCard />
        </div>
      )}

      {activeTab === "activity" && (
        <div className="space-y-4">
          <ConsistencyHeatmap activityByDate={activityByDate} />
        </div>
      )}

      {activeTab === "learning" && (
        <div className="space-y-4">
          <LearningHubCard />
        </div>
      )}
    </div>
  );
}

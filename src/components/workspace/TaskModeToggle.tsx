// src/components/workspace/TaskModeToggle.tsx
"use client";

import { useTaskMode } from "@/context/WorkspaceContext";
import { Globe2, Users } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * Animated Global <-> Squad task switch.
 * Purely a consumer of useTaskMode() — no local state, no API calls here.
 * Segmented toggle rendered on the shared ui/tabs primitives; the Radix
 * tablist/tab roles and aria-selected state are provided by TabsList/TabsTrigger.
 */
export function TaskModeToggle() {
  const { mode, toggleTaskMode } = useTaskMode();

  return (
    <Tabs
      value={mode}
      onValueChange={(next) => next !== mode && toggleTaskMode()}
      className="w-fit"
    >
      <TabsList
        aria-label="Task source"
        className="h-auto w-fit gap-1 rounded-full border bg-muted p-1"
      >
        <TabsTrigger
          value="GLOBAL"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none"
        >
          <Globe2 className="h-4 w-4 shrink-0" />
          Global Roadmap
        </TabsTrigger>
        <TabsTrigger
          value="SQUAD"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none"
        >
          <Users className="h-4 w-4 shrink-0" />
          Group Tasks
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

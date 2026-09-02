// src/components/workspace/TaskModeToggle.tsx
"use client";

import { motion } from "framer-motion";
import { useTaskMode } from "@/context/WorkspaceContext";
import { cn } from "@/lib/utils";
import { Globe2, Users } from "lucide-react";

/**
 * Animated Global <-> Squad task switch.
 * Purely a consumer of useTaskMode() — no local state, no API calls here.
 */
export function TaskModeToggle() {
  const { mode, toggleTaskMode } = useTaskMode();

  return (
    <div
      role="tablist"
      aria-label="Task source"
      className="relative inline-flex w-fit rounded-full border bg-muted p-1"
    >
      <motion.div
        className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-primary shadow"
        animate={{ x: mode === "GLOBAL" ? 0 : "calc(100% + 4px)" }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
      />
      <button
        role="tab"
        aria-selected={mode === "GLOBAL"}
        onClick={() => mode !== "GLOBAL" && toggleTaskMode()}
        className={cn(
          "relative z-10 flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
          mode === "GLOBAL" ? "text-primary-foreground" : "text-muted-foreground"
        )}
      >
        <Globe2 className="h-4 w-4 shrink-0" />
        Global Roadmap
      </button>
      <button
        role="tab"
        aria-selected={mode === "SQUAD"}
        onClick={() => mode !== "SQUAD" && toggleTaskMode()}
        className={cn(
          "relative z-10 flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
          mode === "SQUAD" ? "text-primary-foreground" : "text-muted-foreground"
        )}
      >
        <Users className="h-4 w-4 shrink-0" />
        Squad Tasks
      </button>
    </div>
  );
}

// src/components/workspace/WorkspaceTasksView.tsx
"use client";

import { useEffect } from "react";
import { useWorkspace, TaskSource } from "@/context/WorkspaceContext";
import { TaskModeToggle } from "@/components/workspace/TaskModeToggle";
import { TaskList } from "@/components/dashboard/TaskList";
import { FutureCodeEditor } from "@/components/workspace/FutureCodeEditor";

/**
 * Shared view for both /trainee/roadmap and /trainee/squad-tasks.
 * `initialMode` just pre-selects which side of the Dual-Task toggle is active
 * on load — the underlying state (and the toggle itself) is fully shared via
 * WorkspaceContext, so switching modes never requires a page navigation.
 */
export function WorkspaceTasksView({ initialMode }: { initialMode: TaskSource }) {
  const { state, dispatch, activeSheets, fetchSheets, markTaskDone } = useWorkspace();

  useEffect(() => {
    if (state.task.mode !== initialMode) {
      dispatch({ slice: "task", action: { type: "TASK/SET_MODE", payload: initialMode } });
    }
    fetchSheets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleToggle(taskId: string, sheetId: string) {
    markTaskDone(taskId, sheetId); // optimistic UI update
    await fetch(`/api/tasks/${taskId}/progress`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCompleted: true }),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="text-muted-foreground">Switch between the global roadmap and your squad's custom sheets.</p>
        </div>
        <TaskModeToggle />
      </div>

      {state.task.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading sheets...</p>
      ) : (
        <TaskList sheets={activeSheets} onToggle={handleToggle} />
      )}

      <FutureCodeEditor />
    </div>
  );
}

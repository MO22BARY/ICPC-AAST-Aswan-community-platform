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
  const { state, dispatch, activeSheets, fetchSheets, setTaskCompleted } = useWorkspace();

  useEffect(() => {
    if (state.task.mode !== initialMode) {
      dispatch({ slice: "task", action: { type: "TASK/SET_MODE", payload: initialMode } });
    }
    fetchSheets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleToggle(taskId: string, sheetId: string) {
    // TaskList already refuses to fire onToggle for autoTracked (Codeforces) tasks,
    // but guard here too in case that ever changes — never PATCH a CF task manually.
    const task = activeSheets.find((s) => s.id === sheetId)?.tasks.find((t) => t.id === taskId);
    if (!task || task.autoTracked) return;

    const previousStatus = task.isCompleted;
    const nextStatus = !previousStatus;

    setTaskCompleted(taskId, sheetId, nextStatus); // optimistic UI update

    try {
      const res = await fetch(`/api/tasks/${taskId}/progress`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: nextStatus }),
      });
      if (!res.ok) {
        setTaskCompleted(taskId, sheetId, previousStatus); // rollback on error response
      }
    } catch {
      setTaskCompleted(taskId, sheetId, previousStatus); // rollback on network failure
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="text-muted-foreground">Switch between the global roadmap and your squad&apos;s custom sheets.</p>
        </div>
        <div className="shrink-0">
          <TaskModeToggle />
        </div>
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

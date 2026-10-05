// src/components/workspace/WorkspaceTasksView.tsx
"use client";

import { useEffect, useState } from "react";
import { useWorkspace, TaskSource } from "@/context/WorkspaceContext";
import { TaskModeToggle } from "@/components/workspace/TaskModeToggle";
import { TaskList } from "@/components/dashboard/TaskList";
import { FutureCodeEditor } from "@/components/workspace/FutureCodeEditor";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared view for both /trainee/roadmap and /trainee/squad-tasks.
 * `initialMode` just pre-selects which side of the Dual-Task toggle is active
 * on load — the underlying state (and the toggle itself) is fully shared via
 * WorkspaceContext, so switching modes never requires a page navigation.
 */
export function WorkspaceTasksView({
  initialMode,
  hideTitle = false,
}: {
  initialMode: TaskSource;
  hideTitle?: boolean;
}) {
  const { state, dispatch, activeSheets, fetchSheets, setTaskCompleted } = useWorkspace();
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (state.task.mode !== initialMode) {
      dispatch({ slice: "task", action: { type: "TASK/SET_MODE", payload: initialMode } });
    }
    fetchSheets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSync() {
    setSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await fetch("/api/handles/sync", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSyncFeedback(data.error ?? "Failed to sync.");
      } else {
        await fetchSheets();
        const count = data.newSubmissions ?? 0;
        setSyncFeedback(
          count > 0
            ? `Synced ${count} new solve${count === 1 ? "" : "s"} from Codeforces!`
            : "All solves are up to date."
        );
      }
    } catch {
      setSyncFeedback("Network error while syncing.");
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncFeedback(null), 4500);
    }
  }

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
      {!hideTitle ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">Tasks</h1>
            <p className="text-muted-foreground">Switch between the global roadmap and your group&apos;s custom sheets.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-1.5"
              title="Sync your latest Codeforces solved problems immediately"
            >
              <RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />
              {syncing ? "Syncing..." : "Sync Solves"}
            </Button>
            <div className="shrink-0">
              <TaskModeToggle />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-gray-200 dark:border-zinc-800">
          <p className="text-xs text-muted-foreground">
            Switch between the global roadmap and your training group sheets.
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-1.5 text-xs h-8"
              title="Sync your latest Codeforces solved problems immediately"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
              {syncing ? "Syncing..." : "Sync Solves"}
            </Button>
            <div className="shrink-0">
              <TaskModeToggle />
            </div>
          </div>
        </div>
      )}

      {syncFeedback && (
        <div className="rounded-md border border-primary/20 bg-primary/5 px-3 py-2 text-sm font-medium text-foreground">
          {syncFeedback}
        </div>
      )}

      {state.task.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading sheets...</p>
      ) : (
        <TaskList sheets={activeSheets} onToggle={handleToggle} />
      )}

      <FutureCodeEditor />
    </div>
  );
}

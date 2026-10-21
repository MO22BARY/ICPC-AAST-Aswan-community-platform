// src/components/workspace/WorkspaceTasksView.tsx
"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { TaskList } from "@/components/dashboard/TaskList";
import { SectionHeader } from "@/components/layout/section-header";
import { SyncButton } from "@/components/data-display/sync-button";
import { AlertBanner } from "@/components/feedback/alert-banner";

/**
 * The trainee's sheets page. /api/sheets already filters down to the sheets
 * tagged with the trainee's own level, so this view just renders what arrives.
 */
export function WorkspaceTasksView({ hideTitle = false }: { hideTitle?: boolean }) {
  const { state, activeSheets, fetchSheets } = useWorkspace();
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  useEffect(() => {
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

  return (
    <div className="space-y-6">
      {!hideTitle ? (
        <SectionHeader
          title="Tasks"
          subtitle="Your level's sheets — solves are tracked automatically from Codeforces or marked by a coach."
          actions={<SyncButton onClick={handleSync} busy={syncing} variant="outline" />}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-gray-200 dark:border-zinc-800">
          <p className="text-xs text-muted-foreground">
            Sheets for your level — solves come from your Codeforces sync or a coach.
          </p>
          <SyncButton onClick={handleSync} busy={syncing} variant="outline" />
        </div>
      )}

      {syncFeedback && <AlertBanner variant="info">{syncFeedback}</AlertBanner>}

      {state.task.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading sheets...</p>
      ) : (
        <TaskList sheets={activeSheets} />
      )}

    </div>
  );
}

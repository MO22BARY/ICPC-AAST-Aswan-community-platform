// src/components/workspace/WorkspaceTasksView.tsx
"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { TaskList } from "@/components/dashboard/TaskList";
import { SectionHeader } from "@/components/layout/section-header";
import { SyncButton } from "@/components/data-display/sync-button";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { Toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-error";

/**
 * The trainee's sheets page. /api/sheets already filters down to the sheets
 * tagged with the trainee's own level, so this view just renders what arrives.
 */
export function WorkspaceTasksView({ hideTitle = false }: { hideTitle?: boolean }) {
  const { data: session } = useSession();
  const { state, activeSheets, fetchSheets } = useWorkspace();
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{ text: string; ok: boolean } | null>(null);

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
        setSyncFeedback({
          text: apiErrorMessage(data, "Failed to sync your Codeforces solves."),
          ok: false,
        });
      } else {
        await fetchSheets();
        const count = data.newSubmissions ?? 0;
        setSyncFeedback({
          text: count > 0 ? `Synced ${count} new solve${count === 1 ? "" : "s"}.` : "All solves are up to date.",
          ok: true,
        });
      }
    } catch {
      setSyncFeedback({ text: "Network error while syncing.", ok: false });
    } finally {
      setSyncing(false);
    }
  }

  const syncButton = (
    <SyncButton onClick={handleSync} busy={syncing} variant="outline" />
  );

  return (
    <div className="space-y-4">
      {/* Inside the trainee dashboard tabs the sheet list needs no header of its
          own; the standalone /trainee/roadmap route keeps it. */}
      {!hideTitle && (
        <SectionHeader
          title="Tasks"
          subtitle="Your level's sheets — solves are tracked from Codeforces or marked by a coach."
          actions={syncButton}
          className="scenery-heading"
        />
      )}

      {syncFeedback && (
        <Toast
          variant={syncFeedback.ok ? "success" : "error"}
          onDismiss={() => setSyncFeedback(null)}>
          {syncFeedback.text}
        </Toast>
      )}

      {state.task.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading sheets...</p>
      ) : state.task.error ? (
        <div className="space-y-2">
          <AlertBanner variant="error">
            We couldn&apos;t load your sheets. Check your connection and try again.
          </AlertBanner>
          <Button variant="outline" size="sm" onClick={() => fetchSheets()}>
            Try again
          </Button>
        </div>
      ) : (
        <TaskList sheets={activeSheets} hasGroup={!!session?.user?.squadId} />
      )}
    </div>
  );
}

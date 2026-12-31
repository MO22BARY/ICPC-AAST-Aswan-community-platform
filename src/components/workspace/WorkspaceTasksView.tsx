// src/components/workspace/WorkspaceTasksView.tsx
"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { TaskList } from "@/components/dashboard/TaskList";
import { SectionHeader } from "@/components/layout/section-header";
import { SyncButton } from "@/components/data-display/sync-button";
import { LoadFailed } from "@/components/feedback/load-failed";
import { Toast } from "@/components/feedback/toast";
import { useApi } from "@/hooks/use-api";
import { apiErrorMessage } from "@/lib/api-error";
import { type WorkspaceSheet } from "@/types";

/**
 * The trainee's sheets page. /api/sheets already filters down to the trainee's
 * own sheets, so this view just renders what arrives.
 */
export function WorkspaceTasksView({ hideTitle = false }: { hideTitle?: boolean }) {
  const { data: session } = useSession();
  const { data, failed, refetch } = useApi<{ sheets: WorkspaceSheet[]; totalOnly: boolean }>("/api/sheets");
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  async function handleSync() {
    setSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await fetch("/api/handles/sync", { method: "POST" });
      const answer = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSyncFeedback({
          text: apiErrorMessage(answer, "Failed to sync your Codeforces solves."),
          ok: false,
        });
        return;
      }
      refetch();
      const count = answer.newSubmissions ?? 0;
      setSyncFeedback({
        text: count > 0 ? `Synced ${count} new solve${count === 1 ? "" : "s"}.` : "All solves are up to date.",
        ok: true,
      });
    } catch {
      setSyncFeedback({ text: "Network error while syncing.", ok: false });
    } finally {
      setSyncing(false);
    }
  }

  const syncButton = <SyncButton onClick={handleSync} busy={syncing} variant="outline" />;

  return (
    <div className="space-y-4">
      {/* Inside the trainee dashboard tabs the sheet list needs no header of its
          own; the standalone /trainee/roadmap route keeps it. */}
      {!hideTitle && (
        <SectionHeader
          isPage
          title="Training sheets"
          subtitle="Your level's sheets — solves are tracked from Codeforces or marked by a coach."
          actions={syncButton}
          className="scenery-heading"
        />
      )}
      {hideTitle && !!data?.sheets.length && <div className="flex justify-end">{syncButton}</div>}

      {syncFeedback && (
        <Toast
          variant={syncFeedback.ok ? "success" : "error"}
          onDismiss={() => setSyncFeedback(null)}>
          {syncFeedback.text}
        </Toast>
      )}

      {data ? (
        <TaskList sheets={data.sheets} hasGroup={!!session?.user?.squadId} totalOnly={data.totalOnly} />
      ) : failed ? (
        <LoadFailed
          what="Your sheets"
          onRetry={refetch}
          className="rounded-lg border border-gray-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
        />
      ) : (
        <p className="text-sm text-muted-foreground">Loading sheets...</p>
      )}
    </div>
  );
}

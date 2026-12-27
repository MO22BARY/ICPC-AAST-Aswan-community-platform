"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { HandleVerificationWizard } from "@/components/master-plan/HandleVerificationWizard";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { Toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { SyncButton } from "@/components/data-display/sync-button";
import { apiErrorMessage } from "@/lib/api-error";

interface HandleSummary {
  handle: string;
  currentRating: number | null;
  maxRating: number | null;
}

interface SettingsHandleManagerProps {
  initialHandle: HandleSummary | null;
  isVerified?: boolean;
}

export function SettingsHandleManager({
  initialHandle,
  isVerified = false,
}: SettingsHandleManagerProps) {
  const router = useRouter();
  const [verified, setVerified] = useState(isVerified);
  const [currentHandle, setCurrentHandle] = useState<HandleSummary | null>(initialHandle);
  const [syncing, setSyncing] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ text: string; ok: boolean } | null>(null);

  // A sync can bring a new rating, or a new name after a rename on Codeforces.
  useEffect(() => {
    setCurrentHandle(initialHandle);
    setVerified(isVerified);
  }, [initialHandle, isVerified]);

  async function syncSolvedProblems() {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const response = await fetch("/api/handles/sync", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setSyncMessage({
          text: apiErrorMessage(data, "Could not sync Codeforces submissions."),
          ok: false,
        });
        return;
      }
      const count = data.newSubmissions ?? 0;
      setSyncMessage({
        text:
          count > 0
            ? `Synced ${count} new solved problem${count === 1 ? "" : "s"}.`
            : "Your solved problems are already up to date.",
        ok: true,
      });
      router.refresh();
    } catch {
      setSyncMessage({ text: "Could not reach the sync service. Please try again.", ok: false });
    } finally {
      setSyncing(false);
    }
  }

  async function unlinkHandle() {
    setUnlinking(true);
    setSyncMessage(null);
    try {
      const response = await fetch("/api/handles", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: "CODEFORCES" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setSyncMessage({
          text: apiErrorMessage(data, "Could not remove Codeforces handle."),
          ok: false,
        });
        return;
      }
      setConfirmUnlink(false);
      setVerified(false);
      setCurrentHandle(null);
      setSyncMessage({
        text: "Codeforces handle removed. You can now link and verify another handle below.",
        ok: true,
      });
      router.refresh();
    } catch {
      setSyncMessage({ text: "Could not reach the server. Please try again.", ok: false });
    } finally {
      setUnlinking(false);
    }
  }

  if (verified && currentHandle) {
    return (
      <div className="space-y-3 font-sans text-xs">
        <AlertBanner variant="success">
          <span className="font-bold">Codeforces handle verified</span>
        </AlertBanner>

        <div className="rounded-lg border border-gray-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-sm font-bold text-gray-900 dark:text-gray-100">
                {currentHandle.handle}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Rating {currentHandle.currentRating ?? "—"} · Max {currentHandle.maxRating ?? "—"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <a
                  href={`https://codeforces.com/profile/${encodeURIComponent(currentHandle.handle)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="cf-nav-tab"
                >
                  Profile
                </a>
              </Button>
              <SyncButton
                onClick={syncSolvedProblems}
                busy={syncing}
                disabled={unlinking}
                label="Sync solved problems"
                busyLabel="Syncing..."
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={syncing || unlinking}
                onClick={() => setConfirmUnlink((open) => !open)}
                className="gap-1.5 border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove handle
              </Button>
            </div>
          </div>

          {confirmUnlink && (
            <div className="mt-3 flex flex-col gap-2 rounded border border-red-200 bg-red-50/70 p-3 text-[11px] text-red-900 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-200 sm:flex-row sm:items-center sm:justify-between">
              <p>
                Remove <strong className="font-mono">@{currentHandle.handle}</strong>? You can verify
                another Codeforces handle right away. Already-earned XP stays in your ledger.
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={unlinking}
                  onClick={() => setConfirmUnlink(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={unlinking}
                  onClick={unlinkHandle}
                >
                  {unlinking ? "Removing..." : "Confirm remove"}
                </Button>
              </div>
            </div>
          )}

          {syncMessage && (
            <Toast
              variant={syncMessage.ok ? "success" : "error"}
              onDismiss={() => setSyncMessage(null)}>
              {syncMessage.text}
            </Toast>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 font-sans text-xs">
      {syncMessage ? (
        <Toast
          variant={syncMessage.ok ? "success" : "error"}
          onDismiss={() => setSyncMessage(null)}>
          {syncMessage.text}
        </Toast>
      ) : (
        <AlertBanner variant="info">
          Verify your Codeforces handle to connect your profile.
        </AlertBanner>
      )}

      <HandleVerificationWizard
        onVerified={({ handle, rating, maxRating, xpAwarded, syncError }) => {
          setCurrentHandle({ handle, currentRating: rating, maxRating });
          setVerified(true);
          setSyncMessage(
            syncError
              ? { text: syncError, ok: false }
              : { text: `Handle verified.${xpAwarded > 0 ? ` +${xpAwarded} XP` : ""}`, ok: true }
          );
          router.refresh();
        }}
      />
    </div>
  );
}

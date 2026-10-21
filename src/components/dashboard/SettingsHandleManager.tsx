"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HandleVerificationWizard } from "@/components/master-plan/HandleVerificationWizard";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { Button } from "@/components/ui/button";
import { SyncButton } from "@/components/data-display/sync-button";

interface SettingsHandleManagerProps {
  initialHandle: {
    handle: string;
    currentRating: number | null;
    maxRating: number | null;
    lastSyncedAt: string | null;
  } | null;
  isVerified?: boolean;
}

export function SettingsHandleManager({
  initialHandle,
  isVerified = false,
}: SettingsHandleManagerProps) {
  const router = useRouter();
  const [verified, setVerified] = useState(isVerified);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ text: string; ok: boolean } | null>(null);

  async function syncSolvedProblems() {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const response = await fetch("/api/handles/sync", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setSyncMessage({
          text: typeof data.error === "string" ? data.error : "Could not sync Codeforces submissions.",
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

  if (verified && initialHandle) {
    return (
      <div className="space-y-3 font-sans text-xs">
        <AlertBanner variant="success">
          <span className="font-bold">Codeforces handle verified</span>
        </AlertBanner>

        <div className="rounded-lg border border-gray-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-sm font-bold text-gray-900 dark:text-gray-100">
                {initialHandle.handle}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Rating {initialHandle.currentRating ?? "—"} · Max {initialHandle.maxRating ?? "—"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <a
                  href={`https://codeforces.com/profile/${encodeURIComponent(initialHandle.handle)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Profile
                </a>
              </Button>
              <SyncButton
                onClick={syncSolvedProblems}
                busy={syncing}
                label="Sync solved problems"
                busyLabel="Syncing..."
              />
            </div>
          </div>

          {syncMessage && (
            <AlertBanner
              variant={syncMessage.ok ? "success" : "error"}
              onDismiss={() => setSyncMessage(null)}
              className="mt-3"
            >
              {syncMessage.text}
            </AlertBanner>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 font-sans text-xs">
      <AlertBanner variant="info">
        Verify your Codeforces handle to connect your profile.
      </AlertBanner>

      <HandleVerificationWizard
        onVerificationComplete={() => {
          setVerified(true);
          router.refresh();
        }}
      />
    </div>
  );
}

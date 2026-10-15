"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { HandleVerificationWizard } from "@/components/master-plan/HandleVerificationWizard";
import { ShieldCheck, Sparkles, CheckCircle2, RefreshCw } from "lucide-react";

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
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  async function syncSolvedProblems() {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const response = await fetch("/api/handles/sync", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setSyncMessage(data.error ?? "Could not sync Codeforces submissions.");
        return;
      }
      const count = data.newSubmissions ?? 0;
      setSyncMessage(
        count > 0
          ? `Synced ${count} new solved problem${count === 1 ? "" : "s"}.`
          : "Your solved problems are already up to date."
      );
      router.refresh();
    } catch {
      setSyncMessage("Could not reach the sync service. Please try again.");
    } finally {
      setSyncing(false);
    }
  }

  if (verified && initialHandle) {
    return (
      <div className="space-y-4 font-sans text-xs">
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">Codeforces handle verified</p>
            <p className="text-[11px]">
              Ownership was confirmed through the Codeforces API. Verification is complete and will not be requested again.
            </p>
          </div>
        </div>
        <div className="rounded-md border p-4">
          <p className="font-mono text-sm font-bold">{initialHandle.handle}</p>
          <p className="mt-1 text-muted-foreground">
            Rating: {initialHandle.currentRating ?? "—"} (max {initialHandle.maxRating ?? "—"})
          </p>
          {initialHandle.lastSyncedAt && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              Last synchronized: {new Date(initialHandle.lastSyncedAt).toLocaleString()}
            </p>
          )}
          <a
            href={`https://codeforces.com/profile/${encodeURIComponent(initialHandle.handle)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400"
          >
            Open Codeforces profile
          </a>
          <button
            type="button"
            onClick={syncSolvedProblems}
            disabled={syncing}
            className="ml-3 inline-flex items-center gap-1.5 rounded-md border border-teal-200 px-3 py-1.5 text-xs font-bold text-teal-700 transition-colors hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-teal-900/60 dark:text-teal-300 dark:hover:bg-teal-950/40"
          >
            <RefreshCw className={syncing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            {syncing ? "Syncing..." : "Sync solved problems"}
          </button>
          {syncMessage && (
            <p className="mt-2 text-[11px] text-muted-foreground">{syncMessage}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Verification Status Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-md bg-gray-50 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-xs">
        <div className="flex items-center gap-2">
          {verified ? (
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Handle Verified (Anti-Impersonation Confirmed)</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
              <ShieldCheck className="w-4 h-4" />
              <span>Verify Codeforces Token (+20 XP Bonus Available)</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] text-gray-500">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Profile First-Name Verification</span>
        </div>
      </div>

      {/* Verify Token Form Only (Quick Connect removed as requested) */}
      <div className="pt-1">
        <HandleVerificationWizard
          onVerificationComplete={() => {
            setVerified(true);
            router.refresh();
          }}
        />
      </div>
    </div>
  );
}

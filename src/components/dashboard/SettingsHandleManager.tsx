"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { HandleVerificationWizard } from "@/components/master-plan/HandleVerificationWizard";
import { ShieldCheck, CheckCircle2, RefreshCw } from "lucide-react";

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
      <div className="space-y-3 font-sans text-xs">
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">Codeforces handle verified</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
          <div>
            <p className="font-mono text-sm font-bold">{initialHandle.handle}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Rating {initialHandle.currentRating ?? "—"} · Max {initialHandle.maxRating ?? "—"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://codeforces.com/profile/${encodeURIComponent(initialHandle.handle)}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-slate-50 dark:border-slate-700 dark:text-sky-400 dark:hover:bg-slate-800"
            >
              Profile
            </a>
          <button
            type="button"
            onClick={syncSolvedProblems}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={syncing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            {syncing ? "Syncing..." : "Sync solved problems"}
          </button>
          </div>
          {syncMessage && (
            <p className="w-full text-[11px] text-muted-foreground">{syncMessage}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 font-sans text-xs">
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span className="font-semibold">Verify your Codeforces handle to connect your profile.</span>
        </div>
      </div>

      <HandleVerificationWizard
        onVerificationComplete={() => {
          setVerified(true);
          router.refresh();
        }}
      />
    </div>
  );
}

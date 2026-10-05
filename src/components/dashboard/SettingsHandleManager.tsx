// src/components/dashboard/SettingsHandleManager.tsx
"use client";

import React, { useState } from "react";
import { HandleLinkForm } from "@/components/dashboard/HandleLinkForm";
import { HandleVerificationWizard } from "@/components/master-plan/HandleVerificationWizard";
import { ShieldCheck, Link2, Sparkles, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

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
  const [tab, setTab] = useState<"direct" | "verify">("direct");
  const [verified, setVerified] = useState(isVerified);

  return (
    <div className="space-y-4">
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
              <span>Handle Not Yet Verified via Codeforces Profile (+20 XP Bonus Available)</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab("direct")}
            className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
              tab === "direct"
                ? "bg-blue-600 text-white shadow-2xs"
                : "bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700"
            }`}
          >
            <span className="flex items-center gap-1">
              <Link2 className="w-3 h-3" />
              Quick Connect
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("verify")}
            className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
              tab === "verify"
                ? "bg-blue-600 text-white shadow-2xs"
                : "bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-zinc-700"
            }`}
          >
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" />
              Verify Token (+20 XP)
            </span>
          </button>
        </div>
      </div>

      {/* Direct Link Form */}
      {tab === "direct" && (
        <HandleLinkForm initialHandle={initialHandle} />
      )}

      {/* Anti-Impersonation Wizard Form */}
      {tab === "verify" && (
        <div className="pt-1">
          <HandleVerificationWizard
            onVerificationComplete={() => {
              setVerified(true);
            }}
          />
        </div>
      )}
    </div>
  );
}

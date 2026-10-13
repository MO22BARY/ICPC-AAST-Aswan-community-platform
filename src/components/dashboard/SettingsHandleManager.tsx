"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { HandleVerificationWizard } from "@/components/master-plan/HandleVerificationWizard";
import { ShieldCheck, Sparkles, CheckCircle2 } from "lucide-react";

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

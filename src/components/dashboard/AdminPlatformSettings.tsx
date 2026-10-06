// src/components/dashboard/AdminPlatformSettings.tsx
"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Settings,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Shield,
  Key,
  Globe,
  Trophy,
  ExternalLink,
  Users,
  Building2,
  Calendar,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

export function AdminPlatformSettings() {
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const handleSyncHandles = async () => {
    setSyncing(true);
    setSyncResult(null);
    setSyncError(null);

    try {
      const res = await fetch("/api/handles/sync", {
        method: "POST",
      });
      const data = await res.json();

      if (!res.ok) {
        setSyncError(data.error || "Failed to synchronize Codeforces data.");
      } else {
        setSyncResult(
          data.newSubmissions != null
            ? `Sync completed successfully! Processed new submissions and updated rating.`
            : `Sync completed successfully with Codeforces API!`
        );
      }
    } catch {
      setSyncError("Network error while communicating with Codeforces API proxy.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Control Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-slate-100 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded bg-slate-800 text-white shadow-xs">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100">
              Platform Configuration &amp; Sync Utilities
            </h2>
            <p className="text-xs text-gray-600 dark:text-gray-400">
              Manage community identity, synchronize live Codeforces solves, and verify platform settings.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={handleSyncHandles}
            disabled={syncing}
            size="sm"
            className="text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "Syncing with CF..." : "Sync CF Handles"}</span>
          </Button>
        </div>
      </div>

      {syncResult && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{syncResult}</span>
        </div>
      )}

      {syncError && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2 font-mono">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{syncError}</span>
        </div>
      )}

      {/* Grid: Platform Details & Admin Tools */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Community Info Card */}
        <Card className="p-5 space-y-4 bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800">
          <div className="flex items-center justify-between border-b pb-3 border-gray-100 dark:border-zinc-800">
            <span className="font-bold text-sm text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Community Identity &amp; Season</span>
            </span>
            <Badge variant="outline" className="text-[10px] font-mono border-amber-400/50 text-amber-600 dark:text-amber-400">
              Active Season
            </Badge>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-gray-500 block">Community Platform:</span>
              <span className="font-bold text-gray-900 dark:text-gray-100 text-sm">
                ICPC AAST Aswan Community
              </span>
            </div>

            <div>
              <span className="text-gray-500 block">Official Motto:</span>
              <span className="font-semibold text-red-600 dark:text-red-400 font-mono">
                &ldquo;Don&apos;t stop trying. Sometimes you will reach.&rdquo;
              </span>
            </div>

            <div>
              <span className="text-gray-500 block">Season Target:</span>
              <span className="font-medium text-gray-800 dark:text-gray-200">
                ECPC 2026 Master Plan &amp; Qualifications
              </span>
            </div>

            <div>
              <span className="text-gray-500 block">Physical Headquarters:</span>
              <span className="font-medium text-gray-800 dark:text-gray-200">
                AASTMT Aswan Campus • Rooms 101, 102 &amp; 201
              </span>
            </div>
          </div>
        </Card>

        {/* Quick Credentials & Staff Links */}
        <Card className="p-5 space-y-4 bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800">
          <div className="flex items-center justify-between border-b pb-3 border-gray-100 dark:border-zinc-800">
            <span className="font-bold text-sm text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-600" />
              <span>Quick Navigation &amp; Shortcuts</span>
            </span>
            <Badge variant="outline" className="text-[10px] font-mono text-blue-600 border-blue-300">
              Staff Tools
            </Badge>
          </div>

          <div className="space-y-2.5 text-xs">
            <Link
              href="/"
              className="flex items-center justify-between p-2.5 rounded border border-gray-200 dark:border-zinc-800 hover:border-blue-500 transition-colors bg-gray-50/50 dark:bg-zinc-800/40"
            >
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-600" />
                <span className="font-semibold text-gray-900 dark:text-gray-100">Live Home Feed</span>
              </div>
              <span className="text-gray-400 font-mono text-[11px]">/ »</span>
            </Link>

            <Link
              href="/?tab=scoreboard"
              className="flex items-center justify-between p-2.5 rounded border border-gray-200 dark:border-zinc-800 hover:border-amber-500 transition-colors bg-gray-50/50 dark:bg-zinc-800/40"
            >
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                <span className="font-semibold text-gray-900 dark:text-gray-100">Scoreboard (XP Standings)</span>
              </div>
              <span className="text-gray-400 font-mono text-[11px]">/?tab=scoreboard »</span>
            </Link>

            <Link
              href="/trainee"
              className="flex items-center justify-between p-2.5 rounded border border-gray-200 dark:border-zinc-800 hover:border-emerald-500 transition-colors bg-gray-50/50 dark:bg-zinc-800/40"
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-500" />
                <span className="font-semibold text-gray-900 dark:text-gray-100">Trainee Dashboard Preview</span>
              </div>
              <span className="text-gray-400 font-mono text-[11px]">/trainee »</span>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

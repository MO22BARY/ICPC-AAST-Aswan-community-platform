// src/components/dashboard/AdminSyncSolvesButton.tsx
"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";

export function AdminSyncSolvesButton() {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [msg, setMsg] = useState<string>("");
  const router = useRouter();

  async function handleSync() {
    setLoading(true);
    setStatus("idle");
    setMsg("");
    try {
      const res = await fetch("/api/cron/fetch-solves", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStatus("success");
        setMsg(`Synced ${data.summary?.handlesProcessed || 0} handles (+${data.summary?.newSubmissions || 0} AC)`);
        router.refresh();
      } else {
        setStatus("error");
        setMsg(data.error || "Sync failed");
      }
    } catch (err) {
      setStatus("error");
      setMsg((err as Error).message);
    } finally {
      setLoading(false);
      setTimeout(() => {
        setStatus("idle");
        setMsg("");
      }, 5000);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        onClick={handleSync}
        disabled={loading}
        size="sm"
        variant="outline"
        className="h-8 text-xs font-medium border-sky-500/30 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
        title="Trigger manual Codeforces sync (Vercel Hobby plan runs once daily at 03:00 UTC)"
      >
        <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin text-sky-500" : ""}`} />
        <span>{loading ? "Syncing CF..." : "Sync CF Solves"}</span>
      </Button>

      {status === "success" && (
        <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 animate-in fade-in">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {msg}
        </span>
      )}
      {status === "error" && (
        <span className="flex items-center gap-1 text-[11px] font-mono text-rose-500 animate-in fade-in">
          <AlertCircle className="w-3.5 h-3.5" />
          {msg}
        </span>
      )}
    </div>
  );
}

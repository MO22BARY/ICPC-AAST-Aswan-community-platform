// src/components/dashboard/AdminSyncSolvesButton.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SyncButton } from "@/components/data-display/sync-button";
import { StatusPill } from "@/components/data-display/status-pill";

export function AdminSyncSolvesButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function handleSync() {
    setLoading(true);
    setStatus("idle");
    setMsg("");
    try {
      const res = await fetch("/api/cron/fetch-solves", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStatus("success");
        setMsg(
          `Synced ${data.summary?.handlesProcessed || 0} handles (+${data.summary?.newSubmissions || 0} AC)`
        );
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
      <SyncButton
        onClick={handleSync}
        busy={loading}
        label="Sync CF Solves"
        busyLabel="Syncing CF..."
        variant="outline"
      />

      {status === "success" && <StatusPill color="emerald">{msg}</StatusPill>}
      {status === "error" && (
        <StatusPill color="red" tone="solid">
          {msg}
        </StatusPill>
      )}
    </div>
  );
}

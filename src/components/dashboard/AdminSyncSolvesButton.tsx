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
        const s = data.summary ?? {};
        const failures = Array.isArray(s.failures) ? s.failures.length : 0;
        // Zero-valued counters are omitted: a private-group sheet run records
        // ticks and XP, never AC submission rows, so "+0 AC" would be noise.
        const bits = [
          `Synced ${s.handlesProcessed ?? 0} handle${s.handlesProcessed === 1 ? "" : "s"}`,
          s.newSubmissions ? `+${s.newSubmissions} AC` : null,
          s.groupSolvesSynced
            ? `+${s.groupSolvesSynced} sheet ${s.groupSolvesSynced === 1 ? "tick" : "ticks"}`
            : null,
          // Not a failure, but not a complete run either: a contest bigger than the
          // paging cap holds solves we never fetched, so some ticks can still be missing.
          s.groupContestsTruncated
            ? `group solves capped in ${s.groupContestsTruncated} contest${
                s.groupContestsTruncated === 1 ? "" : "s"
              }`
            : null,
          s.xpAwarded ? `+${s.xpAwarded} XP` : null,
          failures ? `${failures} handle${failures === 1 ? "" : "s"} failed` : null,
        ].filter(Boolean);
        setStatus(failures ? "error" : "success");
        setMsg(bits.join(" · "));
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

// src/components/dashboard/AdminSyncSolvesButton.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SyncButton } from "@/components/data-display/sync-button";
import { StatusPill } from "@/components/data-display/status-pill";
import { apiErrorMessage } from "@/lib/api-error";

interface SyncSummary {
  handlesProcessed?: number;
  batchLimit?: number;
  handlesDeferred?: number;
  newSubmissions?: number;
  groupSolvesSynced?: number;
  groupContestsTruncated?: number;
  groupContestsCold?: number;
  xpAwarded?: number;
  ratingsUpdated?: number;
  failures?: { handle: string; error: string }[];
}

// Each handle costs one Codeforces request plus the courtesy spacing, so a batch
// of forty is a little over a minute: short enough that the pill can count up,
// long enough that the loop is not mostly spent re-reading the same caches.
const SYNC_ALL_BATCH = 40;
// A looping client needs a hard stop, so a server that keeps claiming the full
// batch cannot keep this request loop running for the whole day.
const SYNC_ALL_MAX_BATCHES = 40;

function bitsOf(s: SyncSummary, handlesLabel: string): string[] {
  const failed = (s.failures ?? []).map((f) => f.handle);
  // Zero-valued counters are omitted: a private-group sheet run records ticks and
  // XP, never AC submission rows, so "+0 AC" would be noise.
  return [
    `${handlesLabel} ${s.handlesProcessed ?? 0} handle${s.handlesProcessed === 1 ? "" : "s"}`,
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
    // Named, so the admin knows whose handle to look at.
    failed.length ? `failed: ${failed.slice(0, 3).join(", ")}${failed.length > 3 ? ` and ${failed.length - 3} more` : ""}` : null,
  ].filter((bit): bit is string => Boolean(bit));
}

export function AdminSyncSolvesButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error" | "running">("idle");
  const [msg, setMsg] = useState("");

  const showOutcome = (next: "success" | "error", text: string) => {
    setStatus(next);
    setMsg(text);
    // Long enough to read the counts, short enough not to sit on a stale pill.
    setTimeout(() => {
      setStatus("idle");
      setMsg("");
    }, 8000);
  };

  async function postBatch(limit: number): Promise<SyncSummary> {
    const res = await fetch(`/api/cron/fetch-solves?limit=${limit}`, { method: "POST" }).catch(() => {
      throw new Error("the server could not be reached. Try again.");
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(apiErrorMessage(data, "the server did not finish. Try again."));
    }
    return (data.summary ?? {}) as SyncSummary;
  }

  /**
   * Walk a roster bigger than one batch, a rationed batch at a time. A batch that
   * claims fewer handles than it was given means the backlog is empty; a batch
   * that ran out of clock reports handlesDeferred, and looping again would simply
   * run out of clock again — so it stops and says so.
   */
  async function handleSyncAll() {
    setLoading(true);
    setStatus("running");
    setMsg("Reading Codeforces...");
    const totals: SyncSummary = {};
    let stoppedByClock = false;

    try {
      for (let batch = 1; batch <= SYNC_ALL_MAX_BATCHES; batch++) {
        const summary = await postBatch(SYNC_ALL_BATCH);
        totals.handlesProcessed = (totals.handlesProcessed ?? 0) + (summary.handlesProcessed ?? 0);
        totals.newSubmissions = (totals.newSubmissions ?? 0) + (summary.newSubmissions ?? 0);
        totals.groupSolvesSynced =
          (totals.groupSolvesSynced ?? 0) + (summary.groupSolvesSynced ?? 0);
        totals.xpAwarded = (totals.xpAwarded ?? 0) + (summary.xpAwarded ?? 0);
        totals.ratingsUpdated = (totals.ratingsUpdated ?? 0) + (summary.ratingsUpdated ?? 0);
        // The same contest is re-reported by every batch that reads it again, so
        // the pill shows the worst batch, never a count above the contest count.
        totals.groupContestsTruncated = Math.max(
          totals.groupContestsTruncated ?? 0,
          summary.groupContestsTruncated ?? 0
        );
        totals.failures = [...(totals.failures ?? []), ...(summary.failures ?? [])];

        const deferred = summary.handlesDeferred ?? 0;
        stoppedByClock = deferred > 0;
        setMsg(
          `${bitsOf(totals, "Synced").join(" · ")} · batch ${batch}` +
            (deferred ? ` · ${deferred} left` : "")
        );
        if (deferred > 0 || (summary.handlesProcessed ?? 0) < (summary.batchLimit ?? SYNC_ALL_BATCH))
          break;
        if (batch === SYNC_ALL_MAX_BATCHES) {
          showOutcome(
            "error",
            `Sync stopped after ${SYNC_ALL_MAX_BATCHES} batches with ${totals.handlesProcessed} handles done — run it again to continue.`
          );
          router.refresh();
          return;
        }
      }
      const failures = (totals.failures ?? []).length;
      showOutcome(
        failures || stoppedByClock ? "error" : "success",
        bitsOf(totals, "Synced").join(" · ") +
          (stoppedByClock ? " · the clock ran out, run again to continue" : "")
      );
      router.refresh();
    } catch (err) {
      showOutcome("error", `Sync stopped: ${(err as Error).message}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span role="status">
        {status === "running" && <StatusPill color="sky">{msg}</StatusPill>}
        {status === "success" && <StatusPill color="emerald">{msg}</StatusPill>}
        {status === "error" && (
          <StatusPill color="red" tone="solid">
            {msg}
          </StatusPill>
        )}
      </span>
      <SyncButton
        onClick={handleSyncAll}
        busy={loading}
        label="Sync Codeforces"
        busyLabel="Syncing..."
        variant="outline"
      />
    </div>
  );
}

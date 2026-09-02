// src/components/dashboard/HandleLinkForm.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cfRatingToRank, cn } from "@/lib/utils";
import { Link2, Unlink, CheckCircle2, RefreshCw } from "lucide-react";

interface LinkedHandle {
  handle: string;
  currentRating: number | null;
  maxRating: number | null;
  lastSyncedAt: string | null;
}

export function HandleLinkForm({ initialHandle }: { initialHandle: LinkedHandle | null }) {
  const router = useRouter();
  const [handle, setHandle] = useState(initialHandle);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [unlinking, setUnlinking] = useState(false);

  async function handleLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    const res = await fetch("/api/handles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform: "CODEFORCES", handle: input.trim() }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error?.formErrors?.[0] ?? data.error ?? "Failed to link handle.");
      return;
    }

    setHandle({
      handle: data.platformHandle.handle,
      currentRating: data.platformHandle.currentRating,
      maxRating: data.platformHandle.maxRating,
      lastSyncedAt: data.platformHandle.lastSyncedAt,
    });
    setInput("");
    const solvedCount = data.syncedNewSubmissions ?? 0;
    setSuccess(
      `Linked "${data.platformHandle.handle}" successfully! Synced ${solvedCount} solved problem${
        solvedCount === 1 ? "" : "s"
      } — your dashboard is updating now.`
    );
    router.refresh();
  }

  async function handleUnlink() {
    setError(null);
    setSuccess(null);
    setUnlinking(true);

    const res = await fetch("/api/handles", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform: "CODEFORCES" }),
    });
    setUnlinking(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Failed to unlink handle.");
      return;
    }

    setHandle(null);
    setSuccess("Handle unlinked. Your synced submissions were removed.");
    router.refresh();
  }

  const [syncing, setSyncing] = useState(false);

  async function handleSync() {
    setError(null);
    setSuccess(null);
    setSyncing(true);

    const res = await fetch("/api/handles/sync", {
      method: "POST",
    });
    const data = await res.json().catch(() => ({}));
    setSyncing(false);

    if (!res.ok) {
      setError(data.error ?? "Failed to sync Codeforces data.");
      return;
    }

    const count = data.newSubmissions ?? 0;
    setSuccess(
      count > 0
        ? `Synced ${count} new solved problem${count === 1 ? "" : "s"} from Codeforces!`
        : "All Codeforces solved problems are already up to date!"
    );
    router.refresh();
  }

  if (handle) {
    const rank = cfRatingToRank(handle.currentRating);
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-md border p-4">
          <div>
            <p className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              {handle.handle}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Rating: {handle.currentRating ?? "—"} (max {handle.maxRating ?? "—"})
            </p>
          </div>
          <Badge variant="outline" className={rank.colorClass}>
            {rank.title}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Solved problems sync automatically daily, or you can sync your latest solves right now using the button below.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleSync} disabled={syncing || unlinking}>
            <RefreshCw className={cn("mr-2 h-4 w-4", syncing && "animate-spin")} />
            {syncing ? "Syncing..." : "Sync solves now"}
          </Button>
          <Button variant="destructive" onClick={handleUnlink} disabled={unlinking || syncing}>
            <Unlink className="mr-2 h-4 w-4" />
            {unlinking ? "Unlinking..." : "Unlink handle"}
          </Button>
        </div>
        <AnimatePresence>
          {(error || success) && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`text-sm ${error ? "text-destructive" : "text-green-600"}`}
            >
              {error ?? success}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <form onSubmit={handleLink} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="cf-handle">Codeforces handle</Label>
        <Input
          id="cf-handle"
          required
          minLength={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. tourist"
        />
        <p className="text-xs text-muted-foreground">
          We&apos;ll verify this handle exists on Codeforces before linking it.
        </p>
      </div>
      <AnimatePresence>
        {(error || success) && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`text-sm ${error ? "text-destructive" : "text-green-600"}`}
          >
            {error ?? success}
          </motion.p>
        )}
      </AnimatePresence>
      <Button type="submit" disabled={loading}>
        <Link2 className="mr-2 h-4 w-4" />
        {loading ? "Verifying..." : "Link handle"}
      </Button>
    </form>
  );
}

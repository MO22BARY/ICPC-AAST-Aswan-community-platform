// src/components/dashboard/XpHistory.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { LoadFailed } from "@/components/feedback/load-failed";
import { Spinner } from "@/components/feedback/spinner";
import { Button } from "@/components/ui/button";
import { formatCairoDay } from "@/lib/profile-fields";
import type { XpHistoryRow } from "@/lib/xp-history";
import { cn } from "@/lib/utils";

/** What one member earned and lost, newest first. */
export function XpHistory({ userId }: { userId: string }) {
  const [rows, setRows] = useState<XpHistoryRow[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (after?: string) => {
      setLoading(true);
      setFailed(false);
      try {
        const res = await fetch(`/api/users/${userId}/xp${after ? `?after=${after}` : ""}`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const page = (await res.json()) as { rows: XpHistoryRow[]; hasMore: boolean };
        setRows((seen) => (after && seen ? [...seen, ...page.rows] : page.rows));
        setHasMore(page.hasMore);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const last = rows?.at(-1)?.id;
  if (failed) return <LoadFailed what="The XP history" onRetry={() => load(last)} />;
  if (!rows) {
    return (
      <div className="flex justify-center py-8 text-gray-500 dark:text-gray-400">
        <Spinner label="Loading..." />
      </div>
    );
  }
  if (rows.length === 0) return <EmptyState title="No XP yet." />;

  return (
    <>
      <ul className="divide-y divide-gray-200 dark:divide-zinc-800">
        {rows.map((row) => (
          <li key={row.id} className="flex items-start justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">{row.title}</p>
              <p className="mt-0.5 break-words text-xs text-gray-500 dark:text-gray-400">
                {row.detail && (
                  <>
                    <bdi>{row.detail}</bdi> ·{" "}
                  </>
                )}
                {row.by && <>by {row.by} · </>}
                {formatCairoDay(new Date(row.at))}
                {row.totalOnly && <> · total XP only</>}
              </p>
            </div>
            <span
              className={cn(
                "shrink-0 font-mono text-[13px] font-bold",
                row.amount < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"
              )}
            >
              {row.amount > 0 ? "+" : ""}
              {row.amount}
            </span>
          </li>
        ))}
      </ul>
      {hasMore && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3 w-full"
          disabled={loading}
          onClick={() => load(last)}
        >
          {loading ? "Loading..." : "Show more"}
        </Button>
      )}
    </>
  );
}

// src/components/dashboard/AdminAccountsManager.tsx
"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/forms/search-input";
import { SectionHeader } from "@/components/layout/section-header";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { apiErrorMessage } from "@/lib/api-error";
import { displayNameClass } from "@/lib/community-title";
import {
  accountDeleteBlockReason,
  isStaff,
  roleLabel,
} from "@/lib/roles";
import type { GroupManagerUserRecord } from "@/components/dashboard/AdminGroupsManager";

// One roster record serves both staff tools: the groups manager reads the squad
// fields, the delete list reads the identity fields.
export type AccountRecord = GroupManagerUserRecord & {
  username: string;
  cfRating: number | null;
  titleColor: string | null;
};

interface AdminAccountsManagerProps {
  accounts: AccountRecord[];
  /** Who is asking: the same rule the DELETE route applies, so no dead buttons. */
  viewer: { id: string; role: string };
}

interface Feedback {
  text: string;
  ok: boolean;
}

// A whole roster paints 200 rows and 200 delete buttons; search narrows it first.
const MAX_ROWS = 60;

export function AdminAccountsManager({
  accounts,
  viewer,
}: AdminAccountsManagerProps) {
  const router = useRouter();
  const [rows, setRows] = useState<AccountRecord[]>(accounts);
  const [search, setSearch] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Successes fade on their own; failures stay until dismissed so a refusal
  // isn't gone before it can be read.
  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    if (ok) feedbackTimer.current = setTimeout(() => setFeedback(null), 4000);
  };

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (a) =>
        a.username.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (!!a.cfHandle && a.cfHandle.toLowerCase().includes(q))
    );
  }, [rows, search]);

  const visible = matches.slice(0, MAX_ROWS);

  async function remove(account: AccountRecord) {
    const blocked = accountDeleteBlockReason(viewer, account);
    if (blocked) {
      showFeedback(blocked, false);
      return;
    }
    if (
      !confirm(
        `Delete ${account.name} (@${account.username}) for good?\n\n` +
          "Their attendance, XP, sheet progress and solves are erased and cannot be restored."
      )
    ) {
      return;
    }

    setPendingId(account.id);
    try {
      const res = await fetch(`/api/users/${account.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(apiErrorMessage(data, `Could not delete @${account.username}.`), false);
        return;
      }

      const moved = typeof data.reassignedSheets === "number" ? data.reassignedSheets : 0;
      setRows((prev) => prev.filter((a) => a.id !== account.id));
      router.refresh();
      showFeedback(
        moved > 0
          ? `Deleted @${account.username} — their ${moved} ${moved === 1 ? "sheet stays" : "sheets stay"} under your name.`
          : `Deleted @${account.username}.`
      );
    } catch {
      showFeedback(
        `Network error deleting @${account.username}. The account is still there.`,
        false
      );
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <SectionHeader icon={Users} title={`Accounts (${rows.length})`} />
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Remove an account that left the community or was never meant to be here.
        The delete is final: everything the account earned goes with it. Staff
        accounts and your own are out of reach, and only an Admin removes a
        staff account.
      </p>

      {feedback && (
        <AlertBanner variant={feedback.ok ? "success" : "error"} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </AlertBanner>
      )}

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search by username, name, email or CF handle..."
      />

      {matches.length === 0 ? (
        <EmptyState title="No account matches your search." />
      ) : (
        <div className="max-h-96 divide-y divide-gray-100 overflow-y-auto dark:divide-zinc-800">
          {visible.map((account) => {
            const blocked = accountDeleteBlockReason(viewer, account);
            return (
              <div
                key={account.id}
                className="flex items-center justify-between gap-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span
                    className={`truncate font-bold ${displayNameClass(
                      account.username,
                      account.cfRating,
                      account.titleColor
                    )}`}
                  >
                    {account.name}
                  </span>
                  <span className="ml-1.5 truncate font-mono text-[10px] text-gray-500 dark:text-zinc-500">
                    @{account.username}
                    {account.cfHandle ? ` • ${account.cfHandle}` : ""}
                  </span>
                  <span className="block truncate text-[10px] text-gray-500 dark:text-zinc-500">
                    {account.email}
                    {account.squad?.name ? ` • ${account.squad.name}` : ""}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <StatusPill
                    color={isStaff(account.role) ? "sky" : "neutral"}
                    tone="translucent"
                  >
                    {roleLabel(account.role)}
                  </StatusPill>
                  {pendingId === account.id && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-red-600 dark:text-red-400" />
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-gray-500 hover:text-red-600 dark:text-gray-500"
                    disabled={blocked !== null || pendingId !== null}
                    title={blocked ?? `Delete ${account.username}`}
                    aria-label={`Delete ${account.username}`}
                    onClick={() => remove(account)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
          {matches.length > visible.length && (
            <p className="pt-2 text-[11px] text-gray-500 dark:text-zinc-500">
              {matches.length - visible.length} more not shown — keep typing to narrow
              the list.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

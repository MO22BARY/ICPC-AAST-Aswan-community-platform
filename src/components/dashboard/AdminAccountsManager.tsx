// src/components/dashboard/AdminAccountsManager.tsx
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Trash2, Users } from "lucide-react";
import { CopyButton } from "@/components/forms/copy-button";
import { SearchInput } from "@/components/forms/search-input";
import { SectionHeader } from "@/components/layout/section-header";
import { RowAction, SettingsList, SettingsPanel, SettingsRow } from "@/components/layout/settings-list";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiErrorMessage } from "@/lib/api-error";
import { displayNameClass } from "@/lib/community-title";
import {
  accountDeleteBlockReason,
  canManage,
  isStaff,
  passwordResetBlockReason,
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
  /** Who is asking: the same rules the routes apply, so no button answers with a refusal. */
  viewer: { id: string; username: string; role: string };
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
  const [pending, setPending] = useState<{ id: string; action: "reset" | "delete" } | null>(null);
  /** The temporary password just made. It leaves the page with the box that shows it. */
  const [issued, setIssued] = useState<{ username: string; password: string } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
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
    const confirmed = await confirmAction({
      title: `Delete ${account.name} (@${account.username})?`,
      body: "Their attendance, XP, sheet progress and solves are erased and cannot be restored.",
      action: "Delete account",
    });
    if (!confirmed) return;

    setPending({ id: account.id, action: "delete" });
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
      setPending(null);
    }
  }

  async function resetPassword(account: AccountRecord) {
    const confirmed = await confirmAction({
      title: `Reset the password of ${account.name} (@${account.username})?`,
      body: "Their old password stops working and they are signed out everywhere. You get a temporary one to give them.",
      action: "Reset password",
    });
    if (!confirmed) return;

    setPending({ id: account.id, action: "reset" });
    try {
      const res = await fetch(`/api/users/${account.id}/reset-password`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(apiErrorMessage(data, `Could not reset the password of @${account.username}.`), false);
        return;
      }
      setIssued({ username: account.username, password: data.tempPassword });
    } catch {
      showFeedback("Could not reach the server. Reset it again to get a password you can read.", false);
    } finally {
      setPending(null);
    }
  }

  return (
    <SettingsPanel>
      <SectionHeader
        icon={Users}
        title="Accounts"
        subtitle="Deleting is final. Only an Admin resets a password or removes a staff account."
      />

      {feedback && (
        <Toast variant={feedback.ok ? "success" : "error"} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Toast>
      )}

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search by name, username, email or handle"
      />

      {matches.length === 0 ? (
        <EmptyState title="No account matches your search." />
      ) : (
        <>
          <SettingsList>
            {visible.map((account) => {
              const blocked = accountDeleteBlockReason(viewer, account);
              const resetBlocked = passwordResetBlockReason(viewer, account);
              return (
                <SettingsRow
                  key={account.id}
                  title={
                    <span className={displayNameClass(account.username, account.cfRating, account.titleColor)}>
                      {account.name}
                    </span>
                  }
                  badges={
                    <>
                      <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
                        @{account.username}
                      </span>
                      {isStaff(account.role) && (
                        <StatusPill color="sky" tone="translucent">
                          {roleLabel(account.role)}
                        </StatusPill>
                      )}
                    </>
                  }
                  meta={
                    <>
                      {account.email && <span className="break-all">{account.email}</span>}
                      {account.squad?.name && (
                        <span>
                          {account.email && "· "}
                          {account.squad.name}
                        </span>
                      )}
                    </>
                  }
                  actions={
                    // A refused action says why on hover, so the button stays in place.
                    <>
                      {canManage(viewer.role, "staff") && (
                        <span title={resetBlocked ?? undefined}>
                          <RowAction
                            icon={KeyRound}
                            label={`Reset the password of ${account.username}`}
                            busy={pending?.id === account.id && pending.action === "reset"}
                            disabled={resetBlocked !== null || pending !== null}
                            onClick={() => resetPassword(account)}
                          />
                        </span>
                      )}
                      <span title={blocked ?? undefined}>
                        <RowAction
                          icon={Trash2}
                          label={`Delete ${account.username}`}
                          tone="danger"
                          busy={pending?.id === account.id && pending.action === "delete"}
                          disabled={blocked !== null || pending !== null}
                          onClick={() => remove(account)}
                        />
                      </span>
                    </>
                  }
                />
              );
            })}
          </SettingsList>
          {matches.length > visible.length && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {matches.length - visible.length} more. Search to find them.
            </p>
          )}
        </>
      )}

      <Dialog open={issued !== null} onOpenChange={(open) => !open && setIssued(null)}>
        <DialogContent
          className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-md"
          // Shown once, so a stray click beside the box does not lose it.
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="pr-6 text-base leading-snug">
              Temporary password for @{issued?.username}
            </DialogTitle>
            <DialogDescription className="text-[13px] leading-relaxed">
              It is shown only now. Give it to them, and ask them to change it in Settings.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-zinc-700 dark:bg-zinc-800">
            <code className="min-w-0 select-all break-words font-mono text-sm font-bold">{issued?.password}</code>
            <CopyButton text={issued?.password ?? ""} />
          </div>
          <DialogFooter>
            <Button variant="primaryBlue" size="sm" onClick={() => setIssued(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SettingsPanel>
  );
}

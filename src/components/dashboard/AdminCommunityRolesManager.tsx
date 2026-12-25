// src/components/dashboard/AdminCommunityRolesManager.tsx
"use client";

import { useMemo, useState } from "react";
import { Check, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/forms/search-input";
import { Toast } from "@/components/feedback/toast";
import { EmptyState } from "@/components/feedback/empty-state";
import { SectionHeader } from "@/components/layout/section-header";
import { SettingsList, SettingsPanel } from "@/components/layout/settings-list";
import { TITLE_COLOR_KEYS, titleSwatchClass } from "@/lib/community-title";
import { FOUNDER_TITLE, isFounder } from "@/lib/founder";
import { apiErrorMessage } from "@/lib/api-error";
import { roleLabel } from "@/lib/roles";
import { cn } from "@/lib/utils";

export interface CommunityRoleRecord {
  id: string;
  username: string;
  name: string;
  role: string;
  communityTitle: string | null;
  titleColor: string | null;
}

interface AdminCommunityRolesManagerProps {
  accounts: CommunityRoleRecord[];
}

interface Draft {
  title: string;
  colour: string;
}

// A 200-account roster would paint 200 editor rows on open; search narrows it
// and only these are drawn.
const MAX_ROWS = 60;

const DEFAULT_COLOUR = "gold";

export function AdminCommunityRolesManager({
  accounts,
}: AdminCommunityRolesManagerProps) {
  const [rows, setRows] = useState<CommunityRoleRecord[]>(accounts);
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (a) =>
        a.username.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const visible = matches.slice(0, MAX_ROWS);

  function draftFor(account: CommunityRoleRecord): Draft {
    return (
      drafts[account.id] ?? {
        title: account.communityTitle ?? "",
        colour: account.titleColor ?? DEFAULT_COLOUR,
      }
    );
  }

  function setDraft(account: CommunityRoleRecord, next: Partial<Draft>) {
    setDrafts((prev) => ({
      ...prev,
      [account.id]: { ...draftFor(account), ...next },
    }));
  }

  async function save(account: CommunityRoleRecord) {
    const draft = draftFor(account);
    const title = draft.title.trim();
    setPendingId(account.id);
    setError(null);
    setSavedId(null);
    try {
      const res = await fetch(`/api/users/${account.id}/community-role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        // A blank role clears the colour with it, so no tinted nothing is left behind.
        body: JSON.stringify({ communityTitle: title, titleColor: title ? draft.colour : "" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(apiErrorMessage(data, `Could not save ${account.username}'s role.`));
        return;
      }
      const saved = data.user as { communityTitle: string | null; titleColor: string | null };
      setRows((prev) =>
        prev.map((a) => (a.id === account.id ? { ...a, ...saved } : a))
      );
      setSavedId(account.id);
    } catch {
      setError("Network error saving the community role.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <SettingsPanel>
      <SectionHeader
        icon={ShieldCheck}
        title="Community roles"
        subtitle="The word beside a staff member's username."
      />

      {error && (
        <Toast variant="error" onDismiss={() => setError(null)}>
          {error}
        </Toast>
      )}

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search by username or name"
        className="sm:max-w-xs"
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No account matches that search"
          hint="Clear the search to see the whole roster."
        />
      ) : (
        <>
          <SettingsList>
            {visible.map((account) => {
              const founder = isFounder(account.username);
              const draft = draftFor(account);
              const effectiveColour = draft.title.trim() ? draft.colour : "";
              const dirty =
                draft.title.trim() !== (account.communityTitle ?? "") ||
                effectiveColour !== (account.titleColor ?? "");

              return (
                <li key={account.id} className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-gray-900 dark:text-gray-100">
                      {account.username}
                    </p>
                    <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                      {account.name} · {roleLabel(account.role)}
                    </p>
                  </div>

                  {founder ? (
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {FOUNDER_TITLE} (fixed)
                    </p>
                  ) : (
                    <>
                      <Input
                        value={draft.title}
                        maxLength={24}
                        placeholder="None"
                        aria-label={`Community role for ${account.username}`}
                        disabled={pendingId !== null}
                        onChange={(e) => setDraft(account, { title: e.target.value })}
                        className="h-8 w-[9rem] border-gray-300 bg-white text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <div
                        role="group"
                        aria-label={`Role colour for ${account.username}`}
                        className="flex items-center gap-1.5"
                      >
                        {TITLE_COLOR_KEYS.map((key) => (
                          <button
                            key={key}
                            type="button"
                            aria-label={`${key} colour`}
                            aria-pressed={draft.colour === key}
                            disabled={pendingId !== null}
                            onClick={() => setDraft(account, { colour: key })}
                            className={cn(
                              "h-4 w-4 shrink-0 rounded-full border border-black/10 dark:border-white/25",
                              titleSwatchClass(key),
                              draft.colour === key &&
                                "ring-2 ring-sky-500 ring-offset-1 dark:ring-offset-zinc-900"
                            )}
                          />
                        ))}
                      </div>
                      <Button
                        size="sm"
                        variant="primaryBlue"
                        disabled={!dirty || pendingId !== null}
                        onClick={() => save(account)}
                        className="ml-auto shrink-0 font-bold"
                      >
                        {pendingId === account.id ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : savedId === account.id ? (
                          <Check className="mr-1 h-3.5 w-3.5" />
                        ) : null}
                        Save
                      </Button>
                    </>
                  )}
                </li>
              );
            })}
          </SettingsList>

          {matches.length > visible.length && (
            <p className="pt-1 text-[11px] text-gray-500 dark:text-zinc-400">
              Showing the first {MAX_ROWS} of {matches.length} matches — keep typing to narrow it.
            </p>
          )}
        </>
      )}
    </SettingsPanel>
  );
}

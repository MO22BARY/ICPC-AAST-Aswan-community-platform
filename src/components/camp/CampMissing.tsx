// src/components/camp/CampMissing.tsx
"use client";

import { useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import { StatusPill } from "@/components/data-display/status-pill";
import { EmptyState } from "@/components/feedback/empty-state";
import { CopyButton } from "@/components/forms/copy-button";
import { SearchInput } from "@/components/forms/search-input";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { Button } from "@/components/ui/button";
import { COMMUNITY } from "@/config/community";
import type { CampMissingRow } from "@/lib/camp";
import { formatCairoDay } from "@/lib/profile-fields";

const NO_GROUP = "No group";

const reminderText = (closesOn: string, link: string) =>
  [
    `${COMMUNITY.season.fullName} registration is open until ${formatCairoDay(new Date(`${closesOn}T12:00:00Z`))}.`,
    "Sign in, verify your Codeforces handle, and send your request:",
    link,
  ].join("\n");

/** Who trains here and never asked to join, group by group, with a message to send them. */
export function CampMissing({
  members,
  closesOn,
  link,
}: {
  members: CampMissingRow[];
  /** The last day while registration is open, null while it is not. */
  closesOn: string | null;
  link: string;
}) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"all" | "unverified">("all");

  const unverified = members.filter((row) => !row.handleVerified).length;
  const wanted = query.trim().toLowerCase();
  const groups = useMemo(() => {
    const byGroup = new Map<string, CampMissingRow[]>();
    for (const row of members) {
      if (view === "unverified" && row.handleVerified) continue;
      const matches = [row.name, row.handle, row.username, row.group].some((text) => text?.toLowerCase().includes(wanted));
      if (wanted && !matches) continue;
      const group = row.group ?? NO_GROUP;
      byGroup.set(group, [...(byGroup.get(group) ?? []), row]);
    }
    return [...byGroup].sort(([a], [b]) => Number(a === NO_GROUP) - Number(b === NO_GROUP) || a.localeCompare(b));
  }, [members, view, wanted]);

  if (members.length === 0) return <EmptyState title="Everybody registered" />;

  return (
    <>
      {closesOn && <Reminder text={reminderText(closesOn, link)} />}

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Name, handle or group" className="w-full sm:w-64" />
        {unverified > 0 && unverified < members.length && (
          <SegmentedToggle<"all" | "unverified">
            ariaLabel="Which members"
            value={view}
            onChange={setView}
            options={[
              { value: "all", label: "All" },
              { value: "unverified", label: `Handle not verified ${unverified}` },
            ]}
          />
        )}
      </div>

      {groups.length === 0 ? (
        <EmptyState title="Nobody matches that search" />
      ) : (
        groups.map(([group, rows]) => (
          <section key={group} aria-label={group}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="min-w-0 truncate text-[13px] font-bold text-gray-900 dark:text-gray-100">
                {group} <span className="font-mono font-semibold text-gray-600 dark:text-gray-300">{rows.length}</span>
              </h3>
              <CopyButton text={rows.map((row) => row.name).join("\n")} label="Copy names" />
            </div>
            <ul className="mt-2 grid gap-x-6 border-t border-gray-200 dark:border-zinc-800 sm:grid-cols-2">
              {rows.map((row) => (
                <li
                  key={row.username}
                  className="flex min-w-0 items-center justify-between gap-3 border-b border-gray-200 py-2 dark:border-zinc-800"
                >
                  <span dir="auto" className="min-w-0 truncate text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                    {row.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                    {row.handle ? <CfHandleLink handle={row.handle} /> : "No handle"}
                    {row.handle && !row.handleVerified && <StatusPill color="amber">Not verified</StatusPill>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

function Reminder({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-gray-500/[0.08] p-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-bold text-gray-900 dark:text-gray-100">A message for your groups</p>
        <p className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-gray-600 dark:text-gray-300">{text}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <CopyButton text={text} label="Copy message" />
        <Button asChild variant="primaryBlue" size="sm" className="h-7 text-[11px] font-bold">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="cf-nav-tab"
          >
            <MessageCircle className="h-3 w-3" aria-hidden="true" />
            Send on WhatsApp
          </a>
        </Button>
      </div>
    </div>
  );
}

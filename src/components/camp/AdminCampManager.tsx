// src/components/camp/AdminCampManager.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Settings2, Snowflake } from "lucide-react";
import { CampMissing } from "@/components/camp/CampMissing";
import { CampRequestCard, type Leaving } from "@/components/camp/CampRequestCard";
import { CampSettingsEditor } from "@/components/camp/CampSettingsEditor";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { LoadFailed } from "@/components/feedback/load-failed";
import { Spinner } from "@/components/feedback/spinner";
import { Toast } from "@/components/feedback/toast";
import { CopyButton } from "@/components/forms/copy-button";
import { SearchInput } from "@/components/forms/search-input";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { SectionHeader } from "@/components/layout/section-header";
import { SettingsPanel } from "@/components/layout/settings-list";
import { Button } from "@/components/ui/button";
import { COMMUNITY } from "@/config/community";
import { useApi } from "@/hooks/use-api";
import { apiErrorMessage } from "@/lib/api-error";
import {
  CAMP_REGISTER_PATH,
  closingTime,
  isCampOpen,
  isReady,
  type CampMissingRow,
  type CampRequestRow,
  type CampSettings,
  type CampStatusName,
} from "@/lib/camp";
import { formatCairoDay } from "@/lib/profile-fields";
import { waitLabel } from "@/lib/server-time";
import { LEVEL_1, LEVEL_2 } from "@/lib/squad-level";
import { cn } from "@/lib/utils";

const CAMP = COMMUNITY.season.name;
const REGISTER_LINK = `${COMMUNITY.address}${CAMP_REGISTER_PATH}`;
/** The seal falls and the card folds away before the list is read again. */
const LEAVING_MS = 1400;

interface CampAdmin {
  settings: CampSettings;
  requests: CampRequestRow[];
  /** Members who never asked. */
  missing: CampMissingRow[];
}

type Answer =
  | { action: "accept"; ids: string[]; level: number }
  | { action: "reject"; id: string; reason: string }
  | { action: "reopen"; id: string };

type Shown = CampStatusName | "MISSING";
type View = "all" | "ready" | "look";

interface Feedback {
  text: string;
  ok: boolean;
  undo?: string;
}

const TILES: { key: Shown; label: string }[] = [
  { key: "PENDING", label: "Waiting" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "REJECTED", label: "Rejected" },
  { key: "MISSING", label: "Not registered" },
];

/** Everybody who asked to join the camp, and the switch that opens registration. */
export function AdminCampManager() {
  const { data, setData, failed, refetch } = useApi<CampAdmin>("/api/camp/registrations");
  const [shown, setShown] = useState<Shown>("PENDING");
  const [view, setView] = useState<View>("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<Map<string, Leaving>>(new Map());
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const requests = useMemo(() => data?.requests ?? [], [data]);
  // A list that was read again holds the answers, so nothing is on its way out any more.
  useEffect(() => setLeaving(new Map()), [requests]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const missing = data?.missing ?? [];
  const count = (key: Shown) =>
    key === "MISSING" ? missing.length : requests.filter((row) => row.status === key).length;
  const ready = requests.filter(isReady);
  const wanted = query.trim().toLowerCase();
  const listed = requests.filter(
    (row) =>
      row.status === shown &&
      (shown !== "PENDING" || view === "all" || isReady(row) === (view === "ready")) &&
      (wanted === "" ||
        [row.name, row.handle, row.username, row.university].some((text) => text?.toLowerCase().includes(wanted)))
  );

  async function call(url: string, method: string, body?: unknown): Promise<Record<string, unknown> | null> {
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const answer = await res.json().catch(() => ({}));
      if (res.ok) return answer;
      setFeedback({ text: apiErrorMessage(answer), ok: false });
    } catch {
      setFeedback({ text: "Could not reach the server. Please try again.", ok: false });
    }
    return null;
  }

  const send = (body: Answer) => call("/api/camp/registrations", "PATCH", body);

  /** Seals these cards, then reads the list again. */
  function leave(ids: string[], seal: Leaving) {
    setLeaving((current) => new Map([...current, ...ids.map((id) => [id, seal] as const)]));
    clearTimeout(timer.current);
    timer.current = setTimeout(refetch, LEAVING_MS);
  }

  async function accept(ids: string[], level: number): Promise<number | null> {
    const result = await send({ action: "accept", ids, level });
    if (!result) refetch();
    return result && Number(result.accepted);
  }

  async function acceptOne(row: CampRequestRow, level: number) {
    setBusy(true);
    const accepted = await accept([row.id], level);
    setBusy(false);
    if (accepted === null) return;
    if (accepted === 0) {
      setFeedback({ text: "Not accepted: it was answered already, or the handle is no longer verified.", ok: false });
      return refetch();
    }
    setFeedback({ text: `${row.name} is in Level ${level}.`, ok: true, undo: row.id });
    leave([row.id], "Accepted");
  }

  async function acceptReady() {
    const sure = await confirmAction({
      title: `Accept ${ready.length} ${ready.length === 1 ? "request" : "requests"}?`,
      body: "Each one gets the level they asked for and leaves their group now.",
      action: "Accept",
      safe: true,
    });
    if (!sure) return;
    setBusy(true);
    let total = 0;
    for (const level of [LEVEL_1, LEVEL_2]) {
      const ids = ready.filter((row) => row.level === level).map((row) => row.id);
      if (ids.length === 0) continue;
      const accepted = await accept(ids, level);
      if (accepted === null) break;
      total += accepted;
      leave(ids, "Accepted");
    }
    setBusy(false);
    if (total > 0) setFeedback({ text: `${total} ${total === 1 ? "member is" : "members are"} in ${CAMP}.`, ok: true });
  }

  async function reject(row: CampRequestRow, reason: string) {
    setBusy(true);
    const done = await send({ action: "reject", id: row.id, reason });
    setBusy(false);
    if (!done) return refetch();
    setFeedback({ text: `${row.name} can read why and send again.`, ok: true, undo: row.id });
    leave([row.id], "Rejected");
  }

  async function reopen(id: string) {
    setFeedback(null);
    setBusy(true);
    const done = await send({ action: "reopen", id });
    setBusy(false);
    if (done) setFeedback({ text: "The request waits again.", ok: true });
    clearTimeout(timer.current);
    refetch();
  }

  async function askToReopen(row: CampRequestRow) {
    const sure = await confirmAction({
      title: `Take back the answer to ${row.name}?`,
      body:
        row.status === "ACCEPTED"
          ? "They leave the camp group, return to their old group, and wait again."
          : "Their request waits again.",
      action: "Take it back",
    });
    if (sure) await reopen(row.id);
  }

  async function forgetNumbers() {
    const sure = await confirmAction({
      title: "Delete every WhatsApp number?",
      body: `Do this after ${CAMP}. The requests stay, and the numbers cannot be brought back.`,
      action: "Delete the numbers",
    });
    if (!sure) return;
    const result = await call("/api/camp/registrations", "DELETE");
    if (result) setFeedback({ text: `${result.cleared} numbers deleted.`, ok: true });
    refetch();
  }

  const settings = data?.settings;
  const open = isCampOpen(settings ?? null);

  return (
    <SettingsPanel>
      <SectionHeader
        icon={Snowflake}
        title={CAMP}
        subtitle="Accepting somebody moves them to the camp group at once."
        actions={
          settings && (
            <Button variant="outline" size="sm" onClick={() => setEditing((on) => !on)} aria-expanded={editing}>
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              Settings
            </Button>
          )
        }
      />

      {!data ? (
        failed ? (
          <LoadFailed what="The requests" onRetry={refetch} />
        ) : (
          <div className="flex justify-center py-10 text-gray-500 dark:text-gray-400">
            <Spinner label="Loading the requests..." />
          </div>
        )
      ) : (
        <>
          <RegistrationState settings={data.settings} open={open} onOpen={() => setEditing(true)} />

          {editing && (
            <CampSettingsEditor
              settings={data.settings}
              onClose={() => setEditing(false)}
              onForget={requests.some((row) => row.whatsapp) ? forgetNumbers : null}
              onSave={async (next) => {
                const result = await call("/api/camp/settings", "PUT", next);
                if (!result) return;
                setData((current) => current && { ...current, settings: next });
                setEditing(false);
                setFeedback({
                  text: isCampOpen(next) ? "Saved. Registration is open." : "Saved. Registration is closed.",
                  ok: true,
                });
                refetch();
              }}
            />
          )}

          <div role="group" aria-label="Requests" className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {TILES.map(({ key, label }) => {
              const total = count(key);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={shown === key}
                  onClick={() => setShown(key)}
                  className={cn(
                    "rounded-xl border-2 px-3 py-3 text-left transition-colors duration-200 sm:px-4",
                    shown === key
                      ? "border-sky-600 bg-sky-500/10"
                      : "border-transparent bg-gray-500/[0.08] hover:bg-gray-500/[0.16]"
                  )}
                >
                  <span
                    key={total}
                    className="block font-mono text-2xl font-extrabold leading-none tabular-nums text-gray-900 duration-300 animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none dark:text-gray-50 sm:text-3xl"
                  >
                    {total}
                  </span>
                  <span className="mt-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">{label}</span>
                </button>
              );
            })}
          </div>

          {shown === "ACCEPTED" && count("ACCEPTED") > 0 && <LevelSplit requests={requests} />}

          {shown === "MISSING" ? (
            <CampMissing members={missing} closesOn={open ? data.settings.closesOn : null} link={REGISTER_LINK} />
          ) : requests.length === 0 ? (
            <EmptyState
              icon={Snowflake}
              title="No requests yet"
              hint={open ? "Share the link above in your groups." : "Open registration in Settings first."}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <SearchInput
                  value={query}
                  onChange={setQuery}
                  placeholder="Name, handle or university"
                  className="w-full sm:w-64"
                />
                {shown === "PENDING" && ready.length > 0 && ready.length < count("PENDING") && (
                  <SegmentedToggle<View>
                    ariaLabel="Which waiting requests"
                    value={view}
                    onChange={setView}
                    options={[
                      { value: "all", label: "All" },
                      { value: "ready", label: `Ready ${ready.length}` },
                      { value: "look", label: `Need a look ${count("PENDING") - ready.length}` },
                    ]}
                  />
                )}
                {shown === "PENDING" && ready.length > 1 && (
                  <Button
                    variant="primaryBlue"
                    size="sm"
                    className="w-full font-bold sm:ml-auto sm:w-auto"
                    disabled={busy}
                    onClick={acceptReady}
                  >
                    {busy ? "Accepting..." : `Accept all ${ready.length} ready`}
                  </Button>
                )}
              </div>
              {listed.length === 0 ? (
                <EmptyState
                  title={
                    wanted
                      ? "Nobody matches that search"
                      : shown === "PENDING"
                        ? view === "all"
                          ? "All answered"
                          : "Nobody here"
                        : "Nobody here yet"
                  }
                  hint={!wanted && shown === "PENDING" && view === "all" ? "New requests come here." : undefined}
                />
              ) : (
                <ul className="-mb-3">
                  {listed.map((row) => (
                    <CampRequestCard
                      // A member may change the level while this page is open, and the switch follows it.
                      key={`${row.id}-${row.level}`}
                      row={row}
                      busy={busy}
                      leaving={leaving.get(row.id)}
                      onAccept={(level) => acceptOne(row, level)}
                      onReject={(reason) => reject(row, reason)}
                      onReopen={() => askToReopen(row)}
                    />
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}

      {feedback && (
        <Toast
          variant={feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}
          action={feedback.undo ? { label: "Undo", onClick: () => reopen(feedback.undo!) } : undefined}
        >
          {feedback.text}
        </Toast>
      )}
    </SettingsPanel>
  );
}

/** Is it open, until when, and the link to send people. */
function RegistrationState({ settings, open, onOpen }: { settings: CampSettings; open: boolean; onOpen: () => void }) {
  const left = open ? closingTime(settings.closesOn!).getTime() - Date.now() : 0;
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-gray-500/[0.08] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
          {open && (
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/60 motion-reduce:animate-none" />
          )}
          <span className={cn("relative h-3 w-3 rounded-full", open ? "bg-emerald-600" : "bg-gray-400 dark:bg-zinc-500")} />
        </span>
        <div>
          <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
            {open ? "Registration is open" : settings.closesOn ? "Registration is closed" : "Registration is not open yet"}
          </p>
          <p className="text-xs text-gray-600 dark:text-gray-300">
            {open
              ? `Closes in ${waitLabel(left)}, at the end of ${formatCairoDay(new Date(`${settings.closesOn}T12:00:00Z`))}.`
              : "Members see no register button."}
          </p>
        </div>
      </div>
      {open ? (
        <div className="flex min-w-0 items-center gap-2">
          <code className="min-w-0 truncate rounded-md bg-gray-500/10 px-2 py-1.5 font-mono text-[11px] text-gray-700 dark:text-gray-200">
            {REGISTER_LINK}
          </code>
          <CopyButton text={REGISTER_LINK} label="Copy link" />
        </div>
      ) : (
        <Button variant="primaryBlue" size="sm" className="font-bold" onClick={onOpen}>
          Open registration
        </Button>
      )}
    </div>
  );
}

/** How the accepted are spread over the two groups they are in now. */
function LevelSplit({ requests }: { requests: CampRequestRow[] }) {
  const accepted = requests.filter((row) => row.status === "ACCEPTED");
  const inLevel = (level: number) => accepted.filter((row) => row.campLevel === level).length;
  const [one, two] = [inLevel(LEVEL_1), inLevel(LEVEL_2)];
  if (one + two === 0) return null;
  return (
    <div>
      <div className="flex justify-between text-xs font-semibold text-gray-700 dark:text-gray-200">
        <span>
          <b className="font-mono">{one}</b> in Level 1
        </span>
        <span>
          <b className="font-mono">{two}</b> in Level 2
        </span>
      </div>
      <div className="mt-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        <span className="bg-sky-600 transition-[flex-grow] duration-700 ease-out" style={{ flexGrow: one }} />
        <span className="bg-teal-600 transition-[flex-grow] duration-700 ease-out" style={{ flexGrow: two }} />
      </div>
    </div>
  );
}

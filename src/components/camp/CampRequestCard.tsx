// src/components/camp/CampRequestCard.tsx
"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Check, MessageCircle, RotateCcw, X } from "lucide-react";
import { CampSeal } from "@/components/camp/CampSeal";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import { StatusPill } from "@/components/data-display/status-pill";
import { Form } from "@/components/forms/form";
import { RowAction, RowLink } from "@/components/layout/settings-list";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CampRequestRow } from "@/lib/camp";
import { formatCairoDay } from "@/lib/profile-fields";
import { LEVEL_1, LEVEL_2, type AuthorableLevel } from "@/lib/squad-level";
import { cn } from "@/lib/utils";

/** What goes wrong most often. One press fills the box, and it can still be changed. */
const REASONS = [
  "Write your full name in three parts.",
  "The WhatsApp number does not work.",
  "Start in Level 1, then move up.",
];

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0])
    .join("")
    .toUpperCase();

/** Which seal a card leaves the list with. */
export type Leaving = "Accepted" | "Rejected";

export function CampRequestCard({
  row,
  busy,
  leaving,
  onAccept,
  onReject,
  onReopen,
}: {
  row: CampRequestRow;
  busy: boolean;
  leaving?: Leaving;
  onAccept: (level: AuthorableLevel) => void;
  onReject: (reason: string) => void;
  onReopen: () => void;
}) {
  const [level, setLevel] = useState(row.level as AuthorableLevel);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const waiting = row.status === "PENDING";

  const reject = (event: FormEvent) => {
    event.preventDefault();
    if (reason.trim().length >= 3) onReject(reason.trim());
  };

  return (
    // The row gives its height back only after the seal has been read.
    <li
      className={cn(
        "camp grid transition-[grid-template-rows,opacity] duration-300 ease-in motion-reduce:transition-none",
        leaving ? "grid-rows-[0fr] opacity-0 delay-1000" : "grid-rows-[1fr]"
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <article
          className={cn(
            "relative mb-3 rounded-xl border border-gray-200 bg-gray-500/[0.04] p-4 transition-colors duration-300 dark:border-zinc-800",
            !leaving && "hover:border-sky-400 dark:hover:border-sky-500/60"
          )}
        >
          <div className={cn("transition-opacity duration-200", leaving && "opacity-30")}>
            <div className="flex items-start gap-3">
              <Avatar className="h-11 w-11">
                {row.avatar && <AvatarImage src={row.avatar} alt="" className="object-cover" />}
                <AvatarFallback className="text-xs font-bold">{initials(row.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 dir="auto" className="break-words text-[15px] font-bold leading-tight text-gray-900 dark:text-gray-100">
                    {row.name}
                  </h3>
                  {!row.handleVerified && <StatusPill color="red">Handle not verified</StatusPill>}
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-600 dark:text-gray-300">
                  {row.handle ? <CfHandleLink handle={row.handle} /> : <span>No handle</span>}
                  <span aria-hidden="true">·</span>
                  <span>{formatCairoDay(new Date(row.sentAt))}</span>
                  {!waiting && row.reviewedBy && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>answered by {row.reviewedBy}</span>
                    </>
                  )}
                </p>
              </div>
              <div className="-mr-1 -mt-1 flex shrink-0">
                {row.whatsapp && (
                  <RowLink
                    icon={MessageCircle}
                    label={`WhatsApp ${row.name}: ${row.whatsapp}`}
                    href={`https://wa.me/${row.whatsapp.slice(1)}`}
                  />
                )}
                {!waiting && (
                  <RowAction
                    icon={RotateCcw}
                    label={`Take back the answer to ${row.name}`}
                    disabled={busy}
                    onClick={onReopen}
                  />
                )}
              </div>
            </div>

            <dl className="mt-3.5 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
              <Fact label="Asked for">Level {row.level}</Fact>
              <Fact label="Rating">{row.rating ?? "Unrated"}</Fact>
              <Fact label="Studies">
                <span dir="auto">
                  {row.university}, {row.studyYear}
                </span>
              </Fact>
              <Fact label="Group now">{row.group ?? "None yet"}</Fact>
            </dl>

            {waiting && row.level === LEVEL_2 && row.level2 && <Level2Bar check={row.level2} />}

            {row.status === "REJECTED" && row.rejectReason && (
              <p dir="auto" className="mt-3 text-[13px] text-gray-700 dark:text-gray-300">
                <b>Reason:</b> {row.rejectReason}
              </p>
            )}

            {waiting && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <LevelSwitch name={row.name} level={level} onChange={setLevel} />
                <Button
                  variant="primaryBlue"
                  className="h-9 flex-1 px-5 text-[13px] font-bold sm:flex-none"
                  disabled={busy || !row.handleVerified || rejecting}
                  title={row.handleVerified ? undefined : "They have to verify their handle first."}
                  onClick={() => onAccept(level)}
                >
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                  Accept
                </Button>
                <Button
                  variant="ghost"
                  className="h-9 text-[13px]"
                  disabled={busy}
                  aria-expanded={rejecting}
                  onClick={() => setRejecting((on) => !on)}
                >
                  {rejecting ? "Cancel" : "Reject"}
                </Button>
              </div>
            )}

            {waiting && rejecting && (
              <Form
                onSubmit={reject}
                className="mt-3 space-y-2 border-t border-gray-200 pt-3 duration-200 animate-in fade-in slide-in-from-top-2 motion-reduce:animate-none dark:border-zinc-800"
              >
                <div className="flex flex-wrap gap-1.5">
                  {REASONS.map((text) => (
                    <button
                      key={text}
                      type="button"
                      onClick={() => setReason(text)}
                      className="rounded-full border border-gray-300 px-2.5 py-1 text-xs text-gray-700 transition-colors hover:border-sky-500 dark:border-zinc-700 dark:text-gray-200"
                    >
                      {text}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    autoFocus
                    dir="auto"
                    aria-label={`Why ${row.name} is not accepted`}
                    value={reason}
                    maxLength={300}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="They read this and can fix it."
                    className="h-9 min-w-0 flex-1 text-[13px]"
                  />
                  <Button type="submit" variant="destructive" className="h-9" disabled={busy || reason.trim().length < 3}>
                    <X className="h-4 w-4" aria-hidden="true" />
                    Reject
                  </Button>
                </div>
              </Form>
            )}
          </div>
          {leaving && (
            <span className="absolute inset-0 flex items-center justify-center">
              <CampSeal fresh ink={leaving === "Accepted" ? "yes" : "no"} className="w-44">
                {leaving}
              </CampSeal>
            </span>
          )}
        </article>
      </div>
    </li>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="break-words text-[13px] font-semibold text-gray-900 dark:text-gray-100">{children}</dd>
    </div>
  );
}

/** Whether they earned Level 2, against the number that was asked of them. */
function Level2Bar({ check }: { check: NonNullable<CampRequestRow["level2"]> }) {
  if (check.met === null) {
    return (
      <p className="mt-3 text-[13px] font-semibold text-amber-700 dark:text-amber-300">
        New here, so there is nothing to measure. Level 2 is your call.
      </p>
    );
  }
  const share = check.needed === 0 ? 1 : Math.min(1, check.solved / check.needed);
  return (
    <div className="mt-3">
      <p className="flex justify-between gap-3 text-xs text-gray-600 dark:text-gray-300">
        <span>{check.met ? "Earned Level 2" : "Not there yet for Level 2"}</span>
        <span>
          <b className="font-mono text-gray-900 dark:text-gray-100">
            {check.solved}/{check.needed}
          </b>{" "}
          Level {check.from} solved
        </span>
      </p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-500/20" aria-hidden="true">
        <div
          className={cn(
            "h-full origin-left rounded-full duration-700 animate-in slide-in-from-left-full motion-reduce:animate-none",
            check.met ? "bg-emerald-600 dark:bg-emerald-400" : "bg-amber-500"
          )}
          style={{ width: `${share * 100}%` }}
        />
      </div>
    </div>
  );
}

/** Two levels, one thumb that slides under the chosen one. */
function LevelSwitch({
  name,
  level,
  onChange,
}: {
  name: string;
  level: AuthorableLevel;
  onChange: (level: AuthorableLevel) => void;
}) {
  return (
    <div
      role="group"
      aria-label={`Level for ${name}`}
      className="relative grid h-9 w-full shrink-0 grid-cols-2 sm:w-44 rounded-lg bg-gray-500/15 p-1 text-xs font-bold"
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-camp-face shadow-sm dark:bg-zinc-700 transition-transform duration-200 ease-out motion-reduce:transition-none",
          level === LEVEL_2 && "translate-x-full"
        )}
      />
      {([LEVEL_1, LEVEL_2] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={level === option}
          onClick={() => onChange(option)}
          className={cn(
            "relative rounded-md transition-colors",
            level === option ? "text-camp-main" : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
          )}
        >
          Level {option}
        </button>
      ))}
    </div>
  );
}

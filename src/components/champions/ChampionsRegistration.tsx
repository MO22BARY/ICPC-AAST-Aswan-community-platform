// src/components/champions/ChampionsRegistration.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CHAMPIONS_FORMATS,
  CHAMPIONS_SIZES,
  championsFormat,
  cutPots,
  DEFAULT_CHAMPIONS_SIZE,
  type ChampionsSize,
} from "@/lib/champions-league";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";

export type ChampionsAction = { action: string } & Record<string, unknown>;
export type RunAction = (body: ChampionsAction) => Promise<void>;

export const primaryButton =
  "rounded-full bg-sky-300 px-5 font-bold text-[#0b1450] hover:bg-sky-200";
export const quietButton =
  "rounded-full bg-white/10 px-4 text-white hover:bg-white/20 hover:text-white";

/** A button for something that cannot be taken back: the first press only asks. */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
  className = quietButton,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button variant="ghost" className={className} disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }
  return (
    <span className="flex gap-2">
      <Button
        className="rounded-full bg-amber-300 px-5 font-bold text-[#0b1450] hover:bg-amber-200"
        disabled={disabled}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button variant="ghost" className={quietButton} onClick={() => setAsking(false)}>
        Go back
      </Button>
    </span>
  );
}

export function OpenEditionForm({ busy, run }: { busy: boolean; run: RunAction }) {
  const [title, setTitle] = useState("Champions League 2027");
  const [size, setSize] = useState<ChampionsSize>(DEFAULT_CHAMPIONS_SIZE);
  const format = CHAMPIONS_FORMATS[size];
  return (
    <form
      className="max-w-xl"
      onSubmit={(e) => {
        e.preventDefault();
        void run({ action: "open", title, players: size });
      }}
    >
      <h2 className="text-lg font-bold text-white">Open registration</h2>
      <label htmlFor="champions-title" className="mt-4 block text-sm text-slate-300">
        Name
      </label>
      <Input
        id="champions-title"
        value={title}
        minLength={3}
        maxLength={60}
        required
        onChange={(e) => setTitle(e.target.value)}
        // The winter themes repaint every field light, so this one is light everywhere.
        className="mt-1 !bg-white font-semibold !text-[#0b1450]"
      />
      <fieldset className="mt-4">
        <legend className="text-sm text-slate-300">Players</legend>
        <div className="mt-1 flex gap-2">
          {CHAMPIONS_SIZES.map((option) => (
            <Button
              key={option}
              type="button"
              variant="ghost"
              aria-pressed={size === option}
              onClick={() => setSize(option)}
              className={cn("min-w-14 font-mono", size === option ? primaryButton : quietButton)}
            >
              {option}
            </Button>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 text-sm text-slate-300">
        {format.pots} pots of {format.potSize}, {format.matchesPerPlayer} matches each, {format.totalMatches} in the
        league phase.
      </p>
      <Button type="submit" disabled={busy} className={cn("mt-5", primaryButton)}>
        Open registration
      </Button>
    </form>
  );
}

interface RegistrationProps {
  edition: ChampionsEditionView;
  myEntryId: string | null;
  verified: boolean;
  canHost: boolean;
  busy: boolean;
  run: RunAction;
}

export function ChampionsRegistration({ edition, myEntryId, verified, canHost, busy, run }: RegistrationProps) {
  const format = championsFormat(edition.players);
  const { entries } = edition;
  const missing = edition.players - entries.length;
  const pots = cutPots(entries, format.potSize);
  const seededByHand = entries.some((e) => e.seed !== null);

  const move = (from: number, to: number) => {
    const order = entries.map((e) => e.id);
    [order[from], order[to]] = [order[to], order[from]];
    void run({ action: "seed", order });
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Registration</h2>
          <p className="mt-1 text-sm text-slate-300">
            <span className="font-mono font-bold text-white">
              {entries.length}/{edition.players}
            </span>{" "}
            {missing ? `players in, ${missing} to go` : "players in. Ready for the draw."}
          </p>
        </div>
        {myEntryId ? (
          <Button variant="ghost" disabled={busy} className={quietButton} onClick={() => run({ action: "leave" })}>
            Leave
          </Button>
        ) : !verified ? (
          <Link
            href="/settings"
            className={cn("cf-nav-tab inline-flex h-9 items-center text-sm", primaryButton)}
          >
            Verify your Codeforces handle to join
          </Link>
        ) : (
          missing > 0 && (
            <Button disabled={busy} className={primaryButton} onClick={() => run({ action: "join" })}>
              Join
            </Button>
          )
        )}
      </div>

      {entries.length > 0 && (
        <div className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {pots.map((pot, p) => (
            <section key={p} aria-label={`Pot ${p + 1}`}>
              <h3 className="border-b border-white/25 pb-2 text-sm font-bold text-sky-200">Pot {p + 1}</h3>
              <ol>
                {pot.map((entry, i) => {
                  const at = p * format.potSize + i;
                  return (
                    <li
                      key={entry.id}
                      className={cn(
                        "flex min-h-11 items-center gap-2 border-b border-white/10 py-1.5 text-sm",
                        entry.id === myEntryId && "font-bold text-sky-200"
                      )}
                    >
                      <bdi className="min-w-0 flex-1 truncate text-left" title={entry.name}>
                        {entry.name}
                      </bdi>
                      <span className="font-mono text-xs text-slate-300">{entry.xp} XP</span>
                      {canHost && (
                        <span className="flex">
                          {[
                            { label: "up", to: at - 1, Icon: ArrowUp },
                            { label: "down", to: at + 1, Icon: ArrowDown },
                          ].map(({ label, to, Icon }) => (
                            <Button
                              key={label}
                              variant="ghost"
                              size="icon"
                              disabled={busy || to < 0 || to >= entries.length}
                              aria-label={`Move ${entry.name} ${label}`}
                              onClick={() => move(at, to)}
                              className="h-7 w-7 text-white hover:bg-white/15 hover:text-white"
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </Button>
                          ))}
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={busy}
                            aria-label={`Remove ${entry.name}`}
                            onClick={() => run({ action: "remove", entryId: entry.id })}
                            className="h-7 w-7 text-white hover:bg-red-500/40 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}

      {canHost && (
        <div className="mt-7 flex flex-wrap items-center gap-2">
          <ConfirmButton
            label="Start the draw"
            confirmLabel="Go live to everyone"
            disabled={busy || missing > 0}
            className={primaryButton}
            onConfirm={() => run({ action: "startDraw" })}
          />
          {seededByHand && (
            <Button
              variant="ghost"
              disabled={busy}
              className={quietButton}
              onClick={() => run({ action: "seed", order: null })}
            >
              Seed by XP again
            </Button>
          )}
          <ConfirmButton
            label="Cancel edition"
            confirmLabel="Cancel this edition"
            disabled={busy}
            onConfirm={() => run({ action: "cancel", editionId: edition.id })}
          />
        </div>
      )}
    </>
  );
}

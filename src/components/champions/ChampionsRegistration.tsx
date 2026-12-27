// src/components/champions/ChampionsRegistration.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { championsFormat, cutPots, sideNoun } from "@/lib/champions-league";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { ChampionsTeams } from "./ChampionsTeams";
import { ConfirmButton, goldButton, iconButton, primaryButton, quietButton, SectionHead, type RunAction } from "./ui";

export interface RegistrationProps {
  edition: ChampionsEditionView;
  myEntryId: string | null;
  verified: boolean;
  canHost: boolean;
  busy: boolean;
  run: RunAction;
}

export function ChampionsRegistration(props: RegistrationProps) {
  const { edition, myEntryId, verified, canHost, busy, run } = props;
  const teams = edition.teamSize > 1;
  const side = sideNoun(edition.teamSize);
  const { potSize } = championsFormat(edition);
  const { entries } = edition;
  const missing = edition.players - entries.length;
  const short = teams ? entries.filter((e) => e.members.length < edition.teamSize).length : 0;
  const pots = cutPots(entries, potSize);
  /** The host's tools stay out of the way until they are asked for. */
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  const move = (from: number, to: number) => {
    const order = entries.map((e) => e.id);
    [order[from], order[to]] = [order[to], order[from]];
    void run({ action: "seed", order });
  };

  const waitingFor = missing
    ? `${missing} more ${side}${missing === 1 ? "" : "s"} needed`
    : short
      ? `${short} team${short === 1 ? "" : "s"} not full yet`
      : null;

  return (
    <div className="space-y-7">
      <div>
        <SectionHead title={teams ? "Teams" : "Players"} note={waitingFor ?? "Ready for the draw"}>
          <span className="font-mono text-2xl font-bold text-cup-ink">
            {entries.length}
            <span className="text-base font-normal text-cup-soft">/{edition.players}</span>
          </span>
          {myEntryId ? (
            !teams && (
              <ConfirmButton label="Leave" confirmLabel="Leave the cup" disabled={busy} onConfirm={() => run({ action: "leave" })} />
            )
          ) : !verified ? (
            waitingFor && (
              <Link href="/settings" className={cn("cf-nav-tab inline-flex h-9 items-center text-sm", primaryButton)}>
                Verify your handle to join
              </Link>
            )
          ) : (
            !teams &&
            missing > 0 && (
              <Button disabled={busy} className={primaryButton} onClick={() => run({ action: "join" })}>
                Join
              </Button>
            )
          )}
        </SectionHead>
        <div aria-hidden="true" className="mt-4 h-1.5 overflow-hidden rounded-full bg-cup-tint">
          <div
            className="h-full rounded-full bg-cup-main transition-[width] duration-700"
            style={{ width: `${(entries.length / edition.players) * 100}%` }}
          />
        </div>
      </div>

      {teams && <ChampionsTeams {...props} />}

      {entries.length > 0 && (
        <div className={cn("grid gap-x-10 gap-y-7", pots.length > 1 && "sm:grid-cols-2")}>
          {pots.map((pot, p) => (
            <section key={p} aria-label={pots.length > 1 ? `Pot ${p + 1}` : `${side}s`}>
              {pots.length > 1 && <h3 className="pb-2 text-sm font-bold text-cup-main">Pot {p + 1}</h3>}
              <ol className={cn("border-t border-cup-line", pots.length === 1 && "gap-x-10 sm:grid sm:grid-cols-2")}>
                {pot.map((entry, i) => {
                  const at = p * potSize + i;
                  const mine = entry.id === myEntryId;
                  return (
                    <li key={entry.id} className="flex min-h-12 items-center gap-3 border-b border-cup-line py-2 text-sm">
                      <span className="w-5 shrink-0 text-right font-mono text-xs text-cup-soft">{at + 1}</span>
                      <span className="min-w-0 flex-1 text-left">
                        <bdi
                          className={cn("block truncate font-semibold", mine ? "text-cup-main" : "text-cup-ink")}
                          title={entry.name}
                        >
                          {entry.name}
                        </bdi>
                        {teams && (
                          <bdi className="block truncate text-xs text-cup-soft">
                            {entry.members.map((m) => m.name).join(", ")}
                          </bdi>
                        )}
                      </span>
                      {removing === entry.id ? (
                        <span className="flex gap-1.5">
                          <Button
                            autoFocus
                            disabled={busy}
                            className={goldButton}
                            onClick={() => {
                              setRemoving(null);
                              void run({ action: "remove", entryId: entry.id });
                            }}
                          >
                            Remove
                          </Button>
                          <Button variant="ghost" className={quietButton} onClick={() => setRemoving(null)}>
                            Back
                          </Button>
                        </span>
                      ) : editing ? (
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
                              className={iconButton}
                            >
                              <Icon className="h-4 w-4" />
                            </Button>
                          ))}
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={busy}
                            aria-label={`Remove ${entry.name}`}
                            onClick={() => setRemoving(entry.id)}
                            className={cn(iconButton, "hover:bg-red-500/30")}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </span>
                      ) : (
                        <>
                          {teams && entry.members.length < edition.teamSize && (
                            <span className="text-xs font-bold text-cup-gold">
                              {edition.teamSize - entry.members.length} short
                            </span>
                          )}
                          <span className="font-mono text-xs text-cup-soft">{entry.xp} XP</span>
                        </>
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
        <div className="flex flex-wrap items-center gap-2">
          <ConfirmButton
            label="Start the draw"
            confirmLabel="Go live for everyone"
            disabled={busy || waitingFor !== null}
            className={primaryButton}
            onConfirm={() => run({ action: "startDraw" })}
          />
          {entries.length > 0 && (
            <Button
              variant="ghost"
              className={quietButton}
              aria-pressed={editing}
              onClick={() => {
                setEditing(!editing);
                setRemoving(null);
              }}
            >
              {editing ? "Done" : "Edit list"}
            </Button>
          )}
          {editing && entries.some((e) => e.seed !== null) && (
            <Button
              variant="ghost"
              disabled={busy}
              className={quietButton}
              onClick={() => run({ action: "seed", order: null })}
            >
              Sort by XP
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

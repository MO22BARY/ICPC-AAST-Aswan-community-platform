// src/components/champions/ChampionsTeams.tsx
// A visitor's own team while registration is open: create one, answer an invitation, or fill it.
"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { RegistrationProps } from "./ChampionsRegistration";
import { ConfirmButton, field, panel, primaryButton } from "./ui";

const box = cn(panel, "p-5");

export function ChampionsTeams({ edition, myEntryId, verified, busy, run }: RegistrationProps) {
  const { data: session } = useSession();
  const [invitedTo, setInvitedTo] = useState<string | null>(null);
  useEffect(() => setInvitedTo(new URLSearchParams(window.location.search).get("team")), []);
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);

  const mine = edition.entries.find((e) => e.id === myEntryId);
  const invitation = edition.entries.find((e) => e.id === invitedTo);

  if (mine) {
    const free = edition.teamSize - mine.members.length;
    const iAmCaptain = mine.userId === session?.user?.id;
    const link = `${window.location.origin}/champions?team=${mine.id}`;
    return (
      <section aria-label="Your team" className={box}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="break-words font-bold text-cup-ink">
              <bdi>{mine.name}</bdi>
            </h3>
            <p className="mt-1 text-sm text-cup-soft">
              {free ? `${free} ${free === 1 ? "place" : "places"} left. Share the invite link.` : "Your team is full."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {free > 0 && (
              <Button
                className={primaryButton}
                onClick={() => {
                  navigator.clipboard.writeText(link).then(
                    () => {
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 2_000);
                    },
                    () => window.prompt("Copy this link", link)
                  );
                }}
              >
                {copied ? "Copied" : "Copy invite link"}
              </Button>
            )}
            <ConfirmButton
              label="Leave team"
              confirmLabel={mine.members.length === 1 ? "Delete the team" : "Leave the team"}
              disabled={busy}
              onConfirm={() => run({ action: "leave" })}
            />
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2">
          {mine.members.map((m) => (
            <li key={m.userId} className="flex min-h-9 items-center gap-2 rounded-full bg-cup-tint px-4 text-sm text-cup-ink">
              <bdi>{m.name}</bdi>
              {m.captain && <span className="text-xs text-cup-main">Captain</span>}
              {iAmCaptain && !m.captain && (
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={`Remove ${m.name}`}
                  onClick={() => run({ action: "removeMember", userId: m.userId })}
                  className="-mr-3 h-9 w-9 rounded-full text-cup-ink hover:bg-red-500/30 hover:text-cup-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (!verified) return null;
  const full = invitation && invitation.members.length >= edition.teamSize;
  const room = edition.entries.length < edition.players;
  return (
    <>
      {invitedTo && (
        <section aria-label="Invitation" className={box}>
          {invitation && !full ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="break-words font-bold text-cup-ink">
                  You are invited to <bdi>{invitation.name}</bdi>
                </h3>
                <p className="mt-1 text-sm text-cup-soft">
                  <bdi>{invitation.members.map((m) => m.name).join(", ")}</bdi>
                </p>
              </div>
              <Button
                className={primaryButton}
                disabled={busy}
                onClick={() => run({ action: "joinTeam", entryId: invitation.id })}
              >
                Join
              </Button>
            </div>
          ) : (
            <p className="text-sm text-cup-soft">
              {invitation ? (
                <>
                  <bdi>{invitation.name}</bdi> is already full.
                </>
              ) : (
                "That team no longer exists."
              )}
            </p>
          )}
        </section>
      )}
      {room && (
        <form
          className={box}
          onSubmit={(e) => {
            e.preventDefault();
            void run({ action: "join", team: name.trim() });
          }}
        >
          <label htmlFor="champions-team" className="font-bold text-cup-ink">
            Create a team
          </label>
          <p className="mt-1 text-sm text-cup-soft">{edition.teamSize} players. You get a link to invite the others.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Input
              id="champions-team"
              value={name}
              minLength={2}
              maxLength={30}
              required
              placeholder="Team name"
              onChange={(e) => setName(e.target.value)}
              className={cn("w-full max-w-xs", field)}
            />
            <Button type="submit" className={primaryButton} disabled={busy || name.trim().length < 2}>
              Create
            </Button>
          </div>
        </form>
      )}
    </>
  );
}

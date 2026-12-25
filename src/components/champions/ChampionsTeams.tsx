// src/components/champions/ChampionsTeams.tsx
// A visitor's own team while registration is open: create one, answer an invitation, or fill it.
"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmButton, primaryButton, type RegistrationProps } from "./ChampionsRegistration";

const box = "mt-6 rounded-2xl bg-white/[0.07] p-5";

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
    const link = `${window.location.origin}/champions-league?team=${mine.id}`;
    return (
      <section aria-label="Your team" className={box}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="break-words font-bold text-white">
              <bdi>{mine.name}</bdi>
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              {free ? `${free} ${free === 1 ? "place" : "places"} free. Send the link to your team mates.` : "Your team is complete."}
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
              confirmLabel={mine.members.length === 1 ? "Delete the team" : "Leave"}
              disabled={busy}
              onConfirm={() => run({ action: "leave" })}
            />
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2">
          {mine.members.map((m) => (
            <li key={m.userId} className="flex min-h-9 items-center gap-2 rounded-full bg-white/10 px-4 text-sm text-white">
              <bdi>{m.name}</bdi>
              {m.captain && <span className="text-xs text-sky-200">Captain</span>}
              {iAmCaptain && !m.captain && (
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={`Remove ${m.name}`}
                  onClick={() => run({ action: "removeMember", userId: m.userId })}
                  className="-mr-2 h-7 w-7 rounded-full text-white hover:bg-red-500/40 hover:text-white"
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
                <h3 className="break-words font-bold text-white">
                  You are invited to <bdi>{invitation.name}</bdi>
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  <bdi>{invitation.members.map((m) => m.name).join(", ")}</bdi>
                </p>
              </div>
              <Button
                className={primaryButton}
                disabled={busy}
                onClick={() => run({ action: "joinTeam", entryId: invitation.id })}
              >
                Join the team
              </Button>
            </div>
          ) : (
            <p className="text-sm text-slate-200">
              {invitation ? (
                <>
                  <bdi>{invitation.name}</bdi> is full already.
                </>
              ) : (
                "The team you were invited to is gone."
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
          <label htmlFor="champions-team" className="font-bold text-white">
            Create a team
          </label>
          <p className="mt-1 text-sm text-slate-300">Teams of {edition.teamSize}. You get a link for your team mates.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Input
              id="champions-team"
              value={name}
              minLength={2}
              maxLength={30}
              required
              placeholder="Team name"
              onChange={(e) => setName(e.target.value)}
              // The winter themes repaint every field light, so this one is light everywhere.
              className="w-full max-w-xs !bg-white font-semibold !text-[#0b1450]"
            />
            <Button type="submit" className={primaryButton} disabled={busy || name.trim().length < 2}>
              Create team
            </Button>
          </div>
        </form>
      )}
    </>
  );
}

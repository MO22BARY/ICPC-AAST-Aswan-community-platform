// src/components/duels/team/TeamDuelList.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Plus, UsersRound } from "lucide-react";
import { StatusPill } from "@/components/data-display/status-pill";
import { Button } from "@/components/ui/button";
import type { TeamDuelListItem } from "@/lib/team-duel-store";
import { TEAM_RULES, teamName } from "@/lib/team-duels";

const POLL_MS = 15_000;

const stateOf = (d: TeamDuelListItem) =>
  d.status === "LOBBY"
    ? { label: `${d.joined}/${d.teams * d.teamSize} joined`, color: "sky" as const }
    : d.status === "ACTIVE"
      ? { label: "Live", color: "emerald" as const }
      : { label: d.winnerTeam === null ? "Draw" : `${teamName(d.winnerTeam)} won`, color: "neutral" as const };

/** The arena's way into team duels: open one, join one, or go back to yours. */
export function TeamDuelList({ live, verified }: { live: boolean; verified: boolean }) {
  const [duels, setDuels] = useState<TeamDuelListItem[]>([]);
  useEffect(() => {
    let gone = false;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/team-duels", { cache: "no-store" });
        const body = await res.json();
        if (!gone && res.ok) setDuels(body.duels);
      } catch {
        // The next round asks again; what is on show stays.
      }
    };
    void load();
    // A tab opened in the background loads when somebody looks at it.
    document.addEventListener("visibilitychange", load);
    const timer = live ? window.setInterval(load, POLL_MS) : undefined;
    return () => {
      gone = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [live]);

  const mineFirst = [...duels].sort((a, b) => rank(a) - rank(b));
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
      <div className="flex items-center justify-between gap-3 border-b border-gray-200/80 bg-gray-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50 sm:px-5">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
          <UsersRound className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" aria-hidden="true" />
          Team duels
        </h2>
        {verified && (
          <Button asChild size="sm" variant="primaryBlue" className="h-8 gap-1.5 text-xs font-bold">
            <Link href="/duels/team/new" className="cf-nav-tab">
              <Plus className="h-3.5 w-3.5" /> New team duel
            </Link>
          </Button>
        )}
      </div>
      {mineFirst.length === 0 ? (
        <p className="px-4 py-4 text-sm text-gray-600 dark:text-zinc-300 sm:px-5">
          2 to 6 teams, 2 to 6 players each. Open a lobby and share its link.
        </p>
      ) : (
        <ul className="divide-y divide-gray-200/70 dark:divide-white/10">
          {mineFirst.map((d) => {
            const state = stateOf(d);
            return (
              <li key={d.id}>
                <Link
                  href={`/duels/team/${d.id}`}
                  className="cf-nav-tab flex items-center gap-3 px-4 py-3 hover:bg-gray-500/[0.06] dark:hover:bg-white/[0.04] sm:px-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-gray-900 dark:text-gray-50">
                      {d.hostName ?? "Team duel"}
                      {d.mine && d.status !== "COMPLETED" && (
                        <span className="ml-2 text-xs font-bold text-sky-700 dark:text-cyan-300">Yours</span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-gray-600 dark:text-zinc-400">
                      {TEAM_RULES[d.rules].label}, {d.teams === 2 ? `${d.teamSize}v${d.teamSize}` : `${d.teams} teams of ${d.teamSize}`}, {d.problemCount} problems,{" "}
                      {d.durationMinutes} min
                    </span>
                  </span>
                  <StatusPill color={state.color}>{state.label}</StatusPill>
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const ORDER = { ACTIVE: 1, LOBBY: 2, COMPLETED: 3, CANCELLED: 4 } as const;
const rank = (d: TeamDuelListItem) => (d.mine && d.status !== "COMPLETED" ? 0 : ORDER[d.status]);

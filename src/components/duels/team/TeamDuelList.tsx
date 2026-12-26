// src/components/duels/team/TeamDuelList.tsx
"use client";

import { ChevronRight, Plus, UsersRound } from "lucide-react";
import { StatusPill } from "@/components/data-display/status-pill";
import { Button } from "@/components/ui/button";
import type { TeamDuelListItem } from "@/lib/team-duel-store";
import { DUEL_RULES, teamName } from "@/lib/duel-rules";
import { cn } from "@/lib/utils";
import { duelFacts } from "../duel-card";

const stateOf = (d: TeamDuelListItem) =>
  d.status === "LOBBY"
    ? { label: `${d.joined}/${d.teams * d.teamSize} joined`, color: "sky" as const }
    : d.status === "ACTIVE"
      ? { label: "Live", color: "emerald" as const }
      : {
          label: d.winnerTeam === null ? "Draw" : `${teamName(d.winnerTeam)} won`,
          color: "neutral" as const,
        };

/** The arena's way into team duels: open a lobby, join one, or watch one. */
export function TeamDuelList({
  duels,
  shown,
  canCreate,
  onOpen,
  onCreate,
}: {
  duels: TeamDuelListItem[];
  /** The ones already open on the page. */
  shown: string[];
  canCreate: boolean;
  onOpen: (duelId: string) => void;
  onCreate: () => void;
}) {
  const mineFirst = [...duels].sort((a, b) => rank(a) - rank(b));
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/95 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90">
      <div className="flex items-center justify-between gap-3 border-b border-gray-200/80 bg-gray-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50 sm:px-5">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-zinc-200">
          <UsersRound className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300" aria-hidden="true" />
          Team duels
        </h2>
        {canCreate && (
          <Button
            size="sm"
            variant="primaryBlue"
            onClick={onCreate}
            className="h-8 gap-1.5 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" /> New team duel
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
                <button
                  type="button"
                  onClick={() => onOpen(d.id)}
                  aria-current={shown.includes(d.id) ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-500/[0.06] dark:hover:bg-white/[0.04] sm:px-5",
                    shown.includes(d.id) && "bg-sky-500/[0.08] dark:bg-cyan-400/[0.07]",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-gray-900 dark:text-gray-50">
                      {d.hostName ?? "Team duel"}
                      {d.mine && d.status !== "COMPLETED" && (
                        <span className="ml-2 text-xs font-bold text-sky-700 dark:text-cyan-300">Yours</span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-gray-600 dark:text-zinc-400">
                      {DUEL_RULES[d.rules].label} ·{" "}
                      {d.teams === 2 ? `${d.teamSize}v${d.teamSize}` : `${d.teams} teams of ${d.teamSize}`} ·{" "}
                      {duelFacts(d)}
                    </span>
                  </span>
                  <StatusPill color={state.color}>{state.label}</StatusPill>
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                </button>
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

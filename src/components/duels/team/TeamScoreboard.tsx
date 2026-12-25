// src/components/duels/team/TeamScoreboard.tsx
"use client";

import { Trophy } from "lucide-react";
import type { TeamDuelView } from "@/lib/team-duel-store";
import { teamName, type TeamCell } from "@/lib/team-duels";
import { cn } from "@/lib/utils";
import { TEAM_LOOK } from "./team-ui";

export const problemLetter = (order: number) => String.fromCharCode(65 + order);

const head = "px-2 py-2 text-center text-[11px] font-semibold text-gray-500 dark:text-zinc-400";

function Cell({ cell, startedAt, solver }: { cell?: TeamCell; startedAt: number; solver?: string }) {
  const wrong = cell?.wrong ?? 0;
  if (cell?.solvedAt) {
    return (
      <span
        title={`${cell.counts ? "Solved" : "Solved too late"} by ${solver ?? "a member"}`}
        className={cn(
          "flex h-11 flex-col items-center justify-center rounded-lg font-mono leading-tight",
          cell.counts
            ? "bg-emerald-500/20 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200"
            : "bg-gray-500/10 text-gray-500 dark:bg-white/[0.06] dark:text-zinc-400"
        )}
      >
        <span className="text-xs font-bold">{cell.counts ? `+${wrong || ""}` : "late"}</span>
        <span className="text-[11px]">{Math.floor((cell.solvedAt - startedAt) / 60_000)}&prime;</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        "flex h-11 items-center justify-center rounded-lg font-mono text-xs font-bold",
        wrong
          ? "bg-rose-500/15 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300"
          : "bg-gray-500/[0.06] text-transparent dark:bg-white/[0.04]"
      )}
    >
      {wrong ? `-${wrong}` : "·"}
    </span>
  );
}

/** The ICPC table: one row per team, best first, one column per problem. */
export function TeamScoreboard({ duel }: { duel: TeamDuelView }) {
  const startedAt = duel.startedAt ? new Date(duel.startedAt).getTime() : 0;
  const nameOf = new Map(duel.players.map((p) => [p.id, p.name]));
  const myTeam = duel.players.find((p) => p.id === duel.me)?.team;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scoreboard">
      <table className="w-full border-separate border-spacing-x-1 border-spacing-y-1">
        <thead>
          <tr>
            <th scope="col" className={cn(head, "w-8")}>
              #
            </th>
            <th scope="col" className={cn(head, "min-w-28 text-left")}>
              Team
            </th>
            <th scope="col" className={cn(head, "w-14")}>
              {duel.rules === "ICPC" ? "Solved" : "Points"}
            </th>
            {duel.rules === "ICPC" && (
              <th scope="col" className={cn(head, "w-14")}>
                Time
              </th>
            )}
            {duel.problems.map((p) => (
              <th key={p.id} scope="col" className={cn(head, "min-w-12")}>
                {problemLetter(p.order)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {duel.standings.map((row) => (
            <tr key={row.team}>
              <td className="text-center font-mono text-sm font-bold text-gray-600 dark:text-zinc-300">{row.place}</td>
              <th scope="row" className="max-w-52 py-1.5 pl-1 text-left">
                <span className="flex items-center gap-2">
                  <span className={cn("h-7 w-1 shrink-0 rounded-full", TEAM_LOOK[row.team].dot)} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-bold text-gray-900 dark:text-gray-50">
                      <span className="whitespace-nowrap">{teamName(row.team)}</span>
                      {row.team === myTeam && (
                        <span className="rounded bg-sky-600 px-1.5 py-px text-[10px] text-white dark:bg-cyan-400 dark:text-slate-950">
                          You
                        </span>
                      )}
                      {duel.status === "COMPLETED" && duel.winnerTeam === row.team && (
                        <Trophy className="h-3.5 w-3.5 text-amber-500" aria-label="Winner" />
                      )}
                    </span>
                    <span className="block truncate text-[11px] font-medium text-gray-500 dark:text-zinc-400">
                      {duel.players
                        .filter((p) => p.team === row.team)
                        .map((p) => `${p.name.split(" ")[0]}${p.left ? " (left)" : ""}`)
                        .join(", ")}
                    </span>
                  </span>
                </span>
              </th>
              <td className="text-center font-mono text-base font-extrabold text-gray-900 dark:text-gray-50">
                {duel.rules === "ICPC" ? row.solved : row.points}
              </td>
              {duel.rules === "ICPC" && (
                <td className="text-center font-mono text-sm text-gray-600 dark:text-zinc-300">{row.penalty}</td>
              )}
              {duel.problems.map((p) => (
                <td key={p.id}>
                  <Cell
                    cell={row.cells[p.id]}
                    startedAt={startedAt}
                    solver={nameOf.get(row.cells[p.id]?.solvedBy ?? "")}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

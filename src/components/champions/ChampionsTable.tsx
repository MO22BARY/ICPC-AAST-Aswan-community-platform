// src/components/champions/ChampionsTable.tsx
"use client";

import React, { useMemo } from "react";
import { championsFormat } from "@/lib/champions-league";
import { leagueTable } from "@/lib/champions-match";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { panel, SectionHead } from "./ui";

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function ChampionsTable({
  edition,
  myEntryId,
}: {
  edition: ChampionsEditionView;
  myEntryId: string | null;
}) {
  const { directTo, playoffTo, directRound } = championsFormat(edition);
  const names = useMemo(() => new Map(edition.entries.map((e) => [e.id, e.name])), [edition.entries]);
  const table = useMemo(() => leagueTable(edition.entries, edition.matches), [edition]);
  const routeOf = (rank: number) =>
    rank <= directTo
      ? { bar: "bg-emerald-300", to: directRound }
      : rank <= playoffTo
        ? { bar: "bg-zinc-200", to: "Play-offs" }
        : { bar: "bg-zinc-600", to: "Out" };

  const head = "py-2 text-right text-xs font-bold text-zinc-300";
  const cell = "py-2.5 text-right font-mono text-zinc-200";
  const played = edition.matches.filter((m) => m.status === "FINISHED").length;
  const routes = [1, directTo + 1, playoffTo + 1]
    .filter((rank, i, all) => rank <= edition.players && all.indexOf(rank) === i)
    .map(routeOf);
  return (
    <div>
      <SectionHead title="Table" note={`${played} of ${edition.matches.length} matches played`}>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-200">
          {routes.map((r) => (
            <li key={r.to} className="flex items-center gap-2">
              <span className={cn("h-3 w-1 rounded-full", r.bar)} aria-hidden="true" />
              {r.to}
            </li>
          ))}
        </ul>
      </SectionHead>
      <div className={cn(panel, "mt-5 px-3 py-2 sm:px-5")}>
        <table className="w-full table-fixed border-collapse text-left text-sm">
          {/* Not a <thead>: the winter themes repaint it. */}
          <tbody>
            <tr className="border-b border-white/25">
              <th scope="col" className={cn(head, "w-12 pr-3")}>
                <span className="sr-only">Place</span>
              </th>
              <th scope="col" className={cn(head, "text-left")}>
                {edition.teamSize > 1 ? "Team" : "Player"}
              </th>
              {[
                ["P", "Played", ""],
                ["W", "Won", "hidden sm:table-cell"],
                ["D", "Drawn", "hidden sm:table-cell"],
                ["L", "Lost", "hidden sm:table-cell"],
                ["GD", "Goal difference", ""],
                ["Pts", "Points", ""],
              ].map(([short, long, hide]) => (
                <th key={short} scope="col" className={cn(head, "w-10", hide)}>
                  <abbr title={long} className="no-underline">
                    {short}
                  </abbr>
                </th>
              ))}
            </tr>
            {table.map((row) => {
              const route = routeOf(row.rank);
              return (
                <tr
                  key={row.id}
                  className={cn(
                    "border-b",
                    row.rank === edition.players ? "border-transparent" : row.rank === directTo || row.rank === playoffTo ? "border-white/40" : "border-white/10",
                    row.id === myEntryId && "bg-emerald-300/10"
                  )}
                >
                  <td className="py-2.5 pr-3" title={route.to}>
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("h-5 w-1 shrink-0 rounded-full", route.bar)} aria-hidden="true" />
                      <span className="font-mono text-zinc-200">{row.rank}</span>
                    </span>
                  </td>
                  <th
                    scope="row"
                    className={cn("truncate py-2.5 font-semibold", row.id === myEntryId ? "text-emerald-200" : "text-white")}
                  >
                    <bdi>{names.get(row.id)}</bdi>
                  </th>
                  <td className={cell}>{row.played}</td>
                  <td className={cn(cell, "hidden sm:table-cell")}>{row.won}</td>
                  <td className={cn(cell, "hidden sm:table-cell")}>{row.drawn}</td>
                  <td className={cn(cell, "hidden sm:table-cell")}>{row.lost}</td>
                  <td className={cell}>{signed(row.goalsFor - row.goalsAgainst)}</td>
                  <td className={cn(cell, "font-bold text-white")}>{row.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// src/components/champions/ChampionsTable.tsx
"use client";

import React, { useMemo } from "react";
import { championsFormat } from "@/lib/champions-league";
import { leagueTable } from "@/lib/champions-match";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";
import { panel } from "./ui";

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
      ? { bar: "bg-cup-main", to: directRound }
      : rank <= playoffTo
        ? { bar: "bg-cup-seam", to: "Play-offs" }
        : { bar: "bg-cup-press", to: "Out" };

  const head = "py-2 text-right text-xs font-bold text-cup-soft";
  const cell = "py-2.5 text-right font-mono text-cup-soft";
  const routes = [1, directTo + 1, playoffTo + 1]
    .filter((rank, i, all) => rank <= edition.players && all.indexOf(rank) === i)
    .map(routeOf);
  return (
    <div>
      <div className={cn(panel, "px-3 py-2 sm:px-5")}>
        <table className="w-full table-fixed border-collapse text-left text-sm">
          {/* Not a <thead>: the winter themes repaint it. */}
          <tbody>
            <tr className="border-b border-cup-line">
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
                    row.rank === edition.players ? "border-transparent" : row.rank === directTo || row.rank === playoffTo ? "border-cup-seam" : "border-cup-line",
                    row.id === myEntryId && "bg-cup-glow"
                  )}
                >
                  <td className="py-2.5 pr-3" title={route.to}>
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("h-5 w-1 shrink-0 rounded-full", route.bar)} aria-hidden="true" />
                      <span className="font-mono text-cup-soft">{row.rank}</span>
                    </span>
                  </td>
                  <th
                    scope="row"
                    className={cn("truncate py-2.5 font-semibold", row.id === myEntryId ? "text-cup-main" : "text-cup-ink")}
                  >
                    <bdi>{names.get(row.id)}</bdi>
                  </th>
                  <td className={cell}>{row.played}</td>
                  <td className={cn(cell, "hidden sm:table-cell")}>{row.won}</td>
                  <td className={cn(cell, "hidden sm:table-cell")}>{row.drawn}</td>
                  <td className={cn(cell, "hidden sm:table-cell")}>{row.lost}</td>
                  <td className={cell}>{signed(row.goalsFor - row.goalsAgainst)}</td>
                  <td className={cn(cell, "font-bold text-cup-ink")}>{row.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-cup-soft">
        {routes.map((r) => (
          <li key={r.to} className="flex items-center gap-2">
            <span className={cn("h-3 w-1 rounded-full", r.bar)} aria-hidden="true" />
            {r.to}
          </li>
        ))}
      </ul>
    </div>
  );
}

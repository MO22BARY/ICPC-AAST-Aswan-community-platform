// src/components/champions/ChampionsOpponents.tsx
"use client";

import React, { useMemo } from "react";
import { championsFormat } from "@/lib/champions-league";
import type { ChampionsEditionView } from "@/lib/champions-store";
import { cn } from "@/lib/utils";

/** The draw's result sheet: one row per player, home and away opponent from each pot. */
export function ChampionsOpponents({
  edition,
  myEntryId,
}: {
  edition: ChampionsEditionView;
  myEntryId: string | null;
}) {
  const { pots } = championsFormat(edition);
  const opponent = useMemo(() => {
    const byId = new Map(edition.entries.map((e) => [e.id, e]));
    const cells = new Map<string, string>();
    // With one pot there can be several names in a cell.
    // Isolated, so an Arabic name does not pull the comma to its other side.
    const add = (key: string, plain: string) => {
      const name = `\u2068${plain}\u2069`;
      cells.set(key, cells.has(key) ? `${cells.get(key)}, ${name}` : name);
    };
    for (const m of edition.matches) {
      const home = byId.get(m.homeId);
      const away = byId.get(m.awayId);
      if (!home || !away) continue;
      add(`${home.id}:${away.pot}:Home`, away.name);
      add(`${away.id}:${home.pot}:Away`, home.name);
    }
    return cells;
  }, [edition]);
  const columns = Array.from({ length: pots }, (_, p) => p + 1).flatMap((pot) =>
    (["Home", "Away"] as const).map((side) => ({ pot, side }))
  );
  const rows = [...edition.entries].sort(
    (a, b) => Number(b.id === myEntryId) - Number(a.id === myEntryId)
  );

  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Every side and its opponents">
      <table className={cn("w-full border-collapse text-left text-sm", pots > 1 && "min-w-[860px]")}>
        {/* Not a <thead>: the winter themes repaint it. The scopes carry the meaning. */}
        <tbody>
          <tr>
            <th rowSpan={2} scope="col" className="sticky left-0 z-10 bg-[#08140d] py-2 pr-3 font-bold text-white">
              {edition.teamSize > 1 ? "Team" : "Player"}
            </th>
            {Array.from({ length: pots }, (_, p) => (
              <th key={p} colSpan={2} scope="colgroup" className="px-2 pt-2 font-bold text-emerald-200">
                {pots > 1 ? `Pot ${p + 1}` : "Opponents"}
              </th>
            ))}
          </tr>
          <tr className="border-b border-white/25">
            {columns.map(({ pot, side }) => (
              <th
                key={`${pot}${side}`}
                scope="col"
                className={cn("px-2 pb-2 text-xs font-bold", side === "Home" ? "text-emerald-300" : "text-zinc-200")}
              >
                {side}
              </th>
            ))}
          </tr>
        </tbody>
        <tbody>
          {rows.map((entry) => (
            <tr key={entry.id} className="border-b border-white/10">
              <th
                scope="row"
                className={cn(
                  "sticky left-0 z-10 max-w-40 truncate bg-[#08140d] py-2.5 pr-3 font-semibold",
                  entry.id === myEntryId ? "text-emerald-200" : "text-white"
                )}
              >
                <bdi>{entry.name}</bdi>
              </th>
              {columns.map(({ pot, side }) => (
                <td key={`${pot}${side}`} className={cn("px-2 py-2.5 text-zinc-200", pots > 1 && "max-w-36 truncate")}>
                  <bdi>{opponent.get(`${entry.id}:${pot}:${side}`)}</bdi>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

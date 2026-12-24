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
  const { pots } = championsFormat(edition.players);
  const opponent = useMemo(() => {
    const byId = new Map(edition.entries.map((e) => [e.id, e]));
    const cells = new Map<string, string>();
    for (const m of edition.matches) {
      const home = byId.get(m.homeId);
      const away = byId.get(m.awayId);
      if (!home || !away) continue;
      cells.set(`${home.id}:${away.pot}:Home`, away.name);
      cells.set(`${away.id}:${home.pot}:Away`, home.name);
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
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Opponents of every player">
      <table className="w-full min-w-[860px] border-collapse text-left text-sm">
        {/* Not a <thead>: the winter themes repaint it. The scopes carry the meaning. */}
        <tbody>
          <tr>
            <th rowSpan={2} scope="col" className="sticky left-0 z-10 bg-[#0c1445] py-2 pr-3 font-bold text-white">
              Player
            </th>
            {Array.from({ length: pots }, (_, p) => (
              <th key={p} colSpan={2} scope="colgroup" className="px-2 pt-2 font-bold text-sky-200">
                Pot {p + 1}
              </th>
            ))}
          </tr>
          <tr className="border-b border-white/25">
            {columns.map(({ pot, side }) => (
              <th
                key={`${pot}${side}`}
                scope="col"
                className={cn("px-2 pb-2 text-xs font-bold", side === "Home" ? "text-sky-300" : "text-violet-300")}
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
                  "sticky left-0 z-10 max-w-40 truncate bg-[#0c1445] py-2.5 pr-3 font-semibold",
                  entry.id === myEntryId ? "text-sky-200" : "text-white"
                )}
              >
                <bdi>{entry.name}</bdi>
              </th>
              {columns.map(({ pot, side }) => (
                <td key={`${pot}${side}`} className="max-w-36 truncate px-2 py-2.5 text-slate-200">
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

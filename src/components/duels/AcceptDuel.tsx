// src/components/duels/AcceptDuel.tsx
"use client";

import { useState } from "react";
import { Loader2, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DuelCardData } from "./DuelMatchCard";

/** Accepts a duel. In a freestyle one the player first sets a problem for the challenger. */
export function AcceptDuel({
  duel,
  busy,
  disabled,
  onAccept,
}: {
  duel: DuelCardData;
  busy: boolean;
  disabled: boolean;
  onAccept: (duelId: string, pick?: string) => void;
}) {
  const [pick, setPick] = useState("");
  const freestyle = duel.mode === "FREESTYLE";
  return (
    <form
      className="flex min-w-0 flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onAccept(duel.id, freestyle ? pick : undefined);
      }}
    >
      {freestyle && (
        <label className="min-w-0 space-y-1 text-[11px] text-gray-600 dark:text-zinc-400">
          <span className="block">Set a problem for {duel.challenger.name.split(" ")[0]}</span>
          <Input
            required
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            placeholder={`1900A, ${duel.ratingMin}–${duel.ratingMax}`}
            className="h-8 w-40 px-2 font-mono text-xs"
          />
        </label>
      )}
      <Button
        type="submit"
        variant="primaryBlue"
        size="sm"
        disabled={disabled}
        className="h-8 shrink-0 gap-1.5 px-3 text-xs font-bold"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Swords className="h-3.5 w-3.5" />}
        Accept
      </Button>
    </form>
  );
}

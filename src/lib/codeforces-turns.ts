// src/lib/codeforces-turns.ts
// Live matches share one Codeforces allowance: the more players are being watched, the
// longer each match waits for its next reading.
import { CF_REQUEST_SPACING_MS } from "@/lib/codeforces";
import { prisma } from "@/lib/prisma";

/** A match nobody has asked about for this long has no open page, so it takes no share. */
const WATCHED_MS = 3 * 60_000;
/** Shorter than WATCHED_MS, or a waiting match would drop out of the count. */
export const LONGEST_SPACING_MS = 90_000;

interface Turn {
  /** The shortest pause, however quiet it is. */
  least: number;
  /** Handles one reading asks about, out of the players in the match. */
  reads: number;
  players: number;
}

/** How long a match pauses when `watched` players in all are being read. */
export function turnSpacing({ least, reads, players }: Turn, watched: number): number {
  if (players === 0) return least;
  // Everybody is read once per round, and a match gets through its players `reads` at a time.
  const round = Math.max(watched, players) * CF_REQUEST_SPACING_MS;
  return Math.max(least, Math.min(LONGEST_SPACING_MS, (round * reads) / players));
}

/** The pause for one match now. Matches whose time is up wait only for each other. */
export async function fairSpacing({ timeIsUp, ...turn }: Turn & { timeIsUp: boolean }): Promise<number> {
  const now = new Date();
  const since = new Date(now.getTime() - WATCHED_MS);
  const live = { status: "ACTIVE" as const, lastSyncedAt: { gte: since }, ...(timeIsUp ? { endsAt: { lt: now } } : {}) };
  const [duels, teamPlayers, edition] = await Promise.all([
    prisma.duel.count({ where: live }),
    prisma.teamDuelPlayer.count({ where: { leftAt: null, duel: live } }),
    // The league reads one match at a time, whichever has waited longest.
    prisma.championsEdition.findFirst({
      where: { syncedAt: { gte: since }, matches: { some: { status: "LIVE" } } },
      select: { teamSize: true },
    }),
  ]);
  return turnSpacing(turn, duels * 2 + teamPlayers + (edition?.teamSize ?? 0) * 2);
}

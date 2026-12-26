// src/lib/duel-cleanup.ts
// Only an open page asks for the result of a duel. The nightly run ends the ones everybody left.
import { lobbyOpenSince, syncDuel } from "@/lib/duel-store";
import { prisma } from "@/lib/prisma";
import { syncTeamDuel } from "@/lib/team-duel-store";

const HOUR_MS = 60 * 60_000;
/** Each one costs Codeforces requests, and the night belongs to the solve sync. */
const PER_RUN = 10;

/** Answers with how many duels changed. */
export async function closeForgottenDuels(now = new Date()): Promise<number> {
  const forgotten = { status: "ACTIVE" as const, endsAt: { lt: new Date(now.getTime() - HOUR_MS) } };
  const oldest = { where: forgotten, orderBy: { endsAt: "asc" as const }, take: PER_RUN };
  const [duels, teamDuels] = await Promise.all([
    prisma.duel.findMany({ ...oldest, select: { id: true, challengerId: true } }),
    prisma.teamDuel.findMany({ ...oldest, select: { id: true } }),
  ]);
  const reads = [
    ...duels.map((d) => () => syncDuel(d.id, d.challengerId)),
    ...teamDuels.map((d) => () => syncTeamDuel(d.id)),
  ];
  for (const read of reads) {
    await read().catch((err) => console.warn("[duels] A forgotten duel was not settled:", (err as Error).message));
  }

  // What a day of asking could not settle has no result to give.
  const ended = { status: "CANCELLED" as const, completedAt: now };
  const hopeless = { status: "ACTIVE" as const, endsAt: { lt: new Date(now.getTime() - 24 * HOUR_MS) } };
  const closed = await Promise.all([
    prisma.duel.updateMany({ where: hopeless, data: ended }),
    prisma.teamDuel.updateMany({ where: hopeless, data: ended }),
    prisma.duel.updateMany({ where: { status: "WAITING", createdAt: { lt: lobbyOpenSince() } }, data: ended }),
    prisma.teamDuel.updateMany({ where: { status: "LOBBY", createdAt: { lt: lobbyOpenSince() } }, data: ended }),
  ]);
  return reads.length + closed.reduce((sum, { count }) => sum + count, 0);
}

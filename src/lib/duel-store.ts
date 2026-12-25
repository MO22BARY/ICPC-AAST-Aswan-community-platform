// src/lib/duel-store.ts
import { Prisma } from "@prisma/client";
import { computeDuelElo } from "@/lib/duel-rank";

/**
 * Holds these players' rows until the transaction ends, so two requests that would each
 * put the same person in a duel are handled one after the other. Always in id order:
 * two duels between the same pair cannot lock each other out.
 */
export async function holdPlayers(tx: Prisma.TransactionClient, ids: string[]) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR NO KEY UPDATE`;
}

/**
 * Moves both duel ratings for a finished duel (no winner = draw) and returns the changes
 * to store on it. Call it after `holdPlayers`, so it starts from the ratings as they are now.
 */
export async function moveDuelRatings(
  tx: Prisma.TransactionClient,
  { challengerId, opponentId, winnerId }: { challengerId: string; opponentId: string; winnerId: string | null }
) {
  const players = await tx.user.findMany({
    where: { id: { in: [challengerId, opponentId] } },
    select: { id: true, duelRating: true, duelMaxRating: true },
  });
  const rated = (id: string) => players.find((p) => p.id === id);
  const elo = computeDuelElo({
    challengerRating: rated(challengerId)?.duelRating,
    opponentRating: rated(opponentId)?.duelRating,
    outcome: winnerId === challengerId ? 1 : winnerId === opponentId ? 0 : 0.5,
  });
  for (const [id, after] of [
    [challengerId, elo.challengerAfter],
    [opponentId, elo.opponentAfter],
  ] as const) {
    await tx.user.update({
      where: { id },
      data: { duelRating: after, duelMaxRating: Math.max(rated(id)?.duelMaxRating ?? 0, after) },
    });
  }
  return { challengerDelta: elo.challengerDelta, opponentDelta: elo.opponentDelta };
}

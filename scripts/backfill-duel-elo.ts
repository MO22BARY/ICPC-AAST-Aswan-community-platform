// scripts/backfill-duel-elo.ts
// Replays all COMPLETED duels in chronological order to populate User.duelRating,
// User.duelMaxRating, Duel.challengerDelta, and Duel.opponentDelta idempotently.
import { prisma } from "@/lib/prisma";
import { computeDuelElo } from "@/lib/duel-rank";

async function main() {
  const completed = await prisma.duel.findMany({
    where: { status: "COMPLETED", opponentId: { not: null } },
    orderBy: [{ completedAt: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      challengerId: true,
      opponentId: true,
      winnerId: true,
    },
  });

  const ratings = new Map<string, number>();
  const peaks = new Map<string, number>();

  for (const d of completed) {
    if (!d.opponentId) continue;
    const elo = computeDuelElo({
      challengerRating: ratings.get(d.challengerId) ?? null,
      opponentRating: ratings.get(d.opponentId) ?? null,
      outcome: d.winnerId === d.challengerId ? 1 : d.winnerId === d.opponentId ? 0 : 0.5,
    });

    ratings.set(d.challengerId, elo.challengerAfter);
    ratings.set(d.opponentId, elo.opponentAfter);
    peaks.set(d.challengerId, Math.max(peaks.get(d.challengerId) ?? 0, elo.challengerAfter));
    peaks.set(d.opponentId, Math.max(peaks.get(d.opponentId) ?? 0, elo.opponentAfter));

    await prisma.duel.update({
      where: { id: d.id },
      data: {
        challengerDelta: elo.challengerDelta,
        opponentDelta: elo.opponentDelta,
      },
    });
  }

  for (const [userId, rating] of ratings.entries()) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        duelRating: rating,
        duelMaxRating: peaks.get(userId) ?? rating,
      },
    });
  }

  console.log(`Backfilled Duel Elo across ${completed.length} completed duel(s) for ${ratings.size} player(s).`);
}

main()
  .catch((err) => {
    console.error("Backfill failed:", err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

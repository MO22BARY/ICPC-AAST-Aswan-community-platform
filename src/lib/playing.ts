// src/lib/playing.ts
import { prisma } from "@/lib/prisma";

/**
 * Why a member cannot change their Codeforces handle right now, or null when they can. A match
 * is judged on the handle, so dropping it halfway would let whoever is losing escape.
 */
export async function handleLockedBy(userId: string): Promise<string | null> {
  const side = { OR: [{ userId }, { members: { some: { userId } } }] };
  const [duel, teamDuel, match] = await Promise.all([
    prisma.duel.findFirst({
      where: { status: "ACTIVE", OR: [{ challengerId: userId }, { opponentId: userId }] },
      select: { id: true },
    }),
    prisma.teamDuelPlayer.findFirst({
      where: { userId, leftAt: null, duel: { status: "ACTIVE" } },
      select: { id: true },
    }),
    prisma.championsMatch.findFirst({
      where: { status: "LIVE", OR: [{ home: side }, { away: side }] },
      select: { id: true },
    }),
  ]);
  if (duel || teamDuel) return "You are in a duel. Finish it or leave it before changing your Codeforces handle.";
  if (match) return "Your Champions League match is being played. Change your Codeforces handle after it.";
  return null;
}

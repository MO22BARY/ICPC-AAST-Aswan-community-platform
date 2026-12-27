// src/app/api/duels/[id]/cancel/route.ts
// Before a duel starts it can be called off freely. Once the clock is running, the player
// who leaves loses it: otherwise anybody behind would cancel and keep their rating.
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/roles";
import { holdPlayers, moveDuelRatings } from "@/lib/duel-store";
import { refreshStandings } from "@/lib/standings-cache";
import { awardDuelXp } from "@/lib/xp-engine";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;
  const { id: duelId } = await context.params;
  const body = await req.json().catch(() => null);

  const duel = await prisma.duel.findUnique({
    where: { id: duelId },
    select: {
      status: true,
      mode: true,
      rated: true,
      challengerId: true,
      opponentId: true,
      challenger: { select: { username: true, cfHandle: true } },
      opponent: { select: { username: true, cfHandle: true } },
    },
  });

  if (!duel) {
    return NextResponse.json({ error: "Duel not found." }, { status: 404 });
  }
  if (duel.status !== "WAITING" && duel.status !== "ACTIVE") {
    return NextResponse.json({ error: "Duel has already ended." }, { status: 409 });
  }
  const isParticipant = duel.challengerId === userId || duel.opponentId === userId;
  if (!isParticipant && !isStaff(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const isChallenger = duel.challengerId === userId;
  const rivalId = isChallenger ? duel.opponentId : duel.challengerId;
  const rival = isChallenger ? duel.opponent : duel.challenger;
  // Staff calling off somebody else's duel, or a rival who can no longer be judged on
  // Codeforces, leaves no one to win it.
  const winnerId = duel.status === "ACTIVE" && isParticipant && rival?.cfHandle ? rivalId : null;

  // The rival may have accepted a moment ago; nobody loses a duel they thought was waiting.
  if (winnerId && body?.forfeit !== true) {
    return NextResponse.json(
      { error: "This duel has already started. Leaving it now counts as a loss." },
      { status: 409 }
    );
  }

  const ended = await prisma.$transaction(async (tx) => {
    if (duel.opponentId) await holdPlayers(tx, [duel.challengerId, duel.opponentId]);
    const { count } = await tx.duel.updateMany({
      where: { id: duelId, status: duel.status },
      data: { status: winnerId ? "COMPLETED" : "CANCELLED", winnerId, completedAt: new Date(), ending: winnerId ? "forfeit" : null },
    });
    if (count === 0) return false;
    if (winnerId && duel.opponentId && duel.rated) {
      const deltas = await moveDuelRatings(tx, {
        challengerId: duel.challengerId,
        opponentId: duel.opponentId,
        winnerId,
      });
      await tx.duel.update({ where: { id: duelId }, data: deltas });
    }
    return true;
  });

  if (!ended) {
    return NextResponse.json(
      { error: "This duel has just changed. Look again before leaving it." },
      { status: 409 }
    );
  }

  // The player who stayed won; the one who left did not play it out, so earns nothing.
  if (winnerId && duel.rated) {
    await awardDuelXp({
      userId: winnerId,
      opponentId: userId,
      opponentLabel: (isChallenger ? duel.challenger : duel.opponent)?.username ?? "",
      duelId,
      won: true,
      mode: duel.mode,
    });
  }

  if (winnerId) refreshStandings();
  return NextResponse.json({
    ok: true,
    id: duelId,
    status: winnerId ? "COMPLETED" : "CANCELLED",
    forfeited: Boolean(winnerId),
  });
}

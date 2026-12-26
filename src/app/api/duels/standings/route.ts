// src/app/api/duels/standings/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDuelStandings } from "@/lib/duel-standings";

export const dynamic = "force-dynamic";

const NO_DUELS = { wins: 0, losses: 0, draws: 0 };

// GET /api/duels/standings -> the players with their records, the viewer's own, and the last results.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { lastFinished, players, records, recentDuels } = await getDuelStandings();
  return NextResponse.json({
    lastFinished,
    players: players.map((p) => ({ ...p, ...(records[p.id] ?? NO_DUELS) })),
    record: records[session.user.id] ?? NO_DUELS,
    recentDuels,
  });
}

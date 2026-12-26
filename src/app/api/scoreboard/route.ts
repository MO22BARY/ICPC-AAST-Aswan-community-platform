import { NextRequest, NextResponse } from "next/server";
import type { ScoreboardSeason } from "@/lib/season";
import { getCurrentSeason, getScoreboard } from "@/lib/services/scoreboardService";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const limit = Number(request.nextUrl.searchParams.get("limit"));
  const rawSeason = request.nextUrl.searchParams.get("season")?.toLowerCase();
  // Nobody asked for a period: the season being played now.
  const season: ScoreboardSeason =
    rawSeason === "previous" || rawSeason === "week" || rawSeason === "winter" ? rawSeason : await getCurrentSeason();

  const board = await getScoreboard(season);
  // The standings are ordered by XP, so a small feed is exactly the top of the board.
  return NextResponse.json(
    Number.isInteger(limit) && limit > 0 ? { ...board, trainees: board.trainees.slice(0, limit) } : board
  );
}

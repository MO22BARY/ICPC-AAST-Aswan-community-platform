// src/app/api/puzzle/schedule/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DAYS_SHOWN, scheduleDays } from "@/lib/puzzle-schedule";
import { canManage } from "@/lib/roles";

export const dynamic = "force-dynamic";

// GET /api/puzzle/schedule: today's puzzle and the ones already written for the days after it,
// answers included, for the staff who write them.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "puzzle")) {
    return NextResponse.json({ error: "Forbidden — Admin and Training only" }, { status: 403 });
  }

  const days = scheduleDays(DAYS_SHOWN);
  const puzzles = await prisma.dailyPuzzle.findMany({ where: { date: { in: days } } });
  return NextResponse.json({
    days: days.map((date) => {
      const puzzle = puzzles.find((row) => row.date === date);
      return { date, puzzle: puzzle ? { ...puzzle, codeSnippet: puzzle.codeSnippet ?? undefined } : null };
    }),
  });
}

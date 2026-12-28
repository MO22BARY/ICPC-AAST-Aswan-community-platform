// src/app/api/puzzle/archive/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ARCHIVE_PAGE } from "@/lib/puzzle-schedule";
import { cairoDateString, isCalendarDate } from "@/lib/server-time";

export const dynamic = "force-dynamic";

// GET /api/puzzle/archive?before=YYYY-MM-DD: puzzles whose day is over, newest first. They pay
// nothing any more, so the answer comes with them.
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const today = cairoDateString();
  const asked = request.nextUrl.searchParams.get("before");
  // Never past today: the puzzles after it are written already and are nobody's to read.
  const before = asked && isCalendarDate(asked) && asked < today ? asked : today;

  const rows = await prisma.dailyPuzzle.findMany({
    where: { date: { lt: before } },
    orderBy: { date: "desc" },
    take: ARCHIVE_PAGE + 1,
    include: {
      solves: { where: { userId: session?.user.id ?? "" }, select: { id: true } },
    },
  });
  return NextResponse.json({
    puzzles: rows.slice(0, ARCHIVE_PAGE).map(({ solves, codeSnippet, createdAt: _createdAt, ...puzzle }) => ({
      ...puzzle,
      codeSnippet: codeSnippet ?? undefined,
      solvedByMe: solves.length > 0,
    })),
    hasMore: rows.length > ARCHIVE_PAGE,
  });
}

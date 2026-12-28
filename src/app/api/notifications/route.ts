// src/app/api/notifications/route.ts
// The top-bar bell's feed: the sheets and learning materials of the last week, today's
// puzzle until it is solved, duel challenges still waiting for an answer, and which of them this account has already dismissed. Open
// to anybody signed in.

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { DUEL_RULES } from "@/lib/duel-rules";
import { lobbyOpenSince } from "@/lib/duel-store";
import { prisma } from "@/lib/prisma";
import { cairoDateString, labDayRangeUtc } from "@/lib/server-time";
import { deriveSquadLevel } from "@/lib/squad-level";
import {
  MAX_NOTIFICATIONS,
  MAX_STORED_READS,
  feedWindowStart,
  mergeNotifications,
  notificationHref,
  type NotificationItem,
} from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const since = feedWindowStart();
  const today = cairoDateString();
  const todayStart = labDayRangeUtc(today).start;

  // Cohort content is scoped to the viewer's own derived level, exactly as
  // /api/sheets and the learning hub scope it: an account with no squad level is
  // told about no sheet and no material, because none of it would be his to open.
  const viewer = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { squad: { select: { name: true } } },
  });
  const level = deriveSquadLevel(viewer?.squad?.name);
  const cohortWhere = level === null ? null : { level, createdAt: { gt: since } };

  // Only the columns the panel shows are selected. A material row holds the MCQ
  // answer and a puzzle holds the correct option, and neither belongs in a feed
  // whose only job is to announce that something new exists.
  const [sheets, materials, puzzles, challenges, readRows] = await Promise.all([
    cohortWhere
      ? prisma.sheet.findMany({
          where: cohortWhere,
          orderBy: { createdAt: "desc" },
          take: MAX_NOTIFICATIONS,
          select: { id: true, title: true, level: true, createdAt: true },
        })
      : Promise.resolve([]),
    cohortWhere
      ? prisma.material.findMany({
          where: cohortWhere,
          orderBy: { createdAt: "desc" },
          take: MAX_NOTIFICATIONS,
          select: { id: true, title: true, week: true, level: true, createdAt: true },
        })
      : Promise.resolve([]),
    // The daily puzzle carries no level — every signed-in member sees it. Only today's:
    // a day that is over has no page left to open.
    prisma.dailyPuzzle.findMany({
      where: { date: today, solves: { none: { userId: session.user.id } } },
      select: { id: true, title: true, createdAt: true },
    }),
    prisma.duel.findMany({
      where: { opponentId: session.user.id, status: "WAITING", createdAt: { gte: lobbyOpenSince() } },
      orderBy: { createdAt: "desc" },
      take: MAX_NOTIFICATIONS,
      select: {
        id: true,
        mode: true,
        durationMinutes: true,
        createdAt: true,
        challenger: { select: { name: true } },
      },
    }),
    prisma.notificationRead
      .findMany({
        where: { userId: session.user.id },
        select: { key: true },
        orderBy: { readAt: "desc" },
        take: MAX_STORED_READS,
      })
      .catch(() => [] as { key: string }[]),
  ]);

  const items = mergeNotifications([
    sheets.map(
      (sheet): NotificationItem => ({
        id: sheet.id,
        kind: "sheet",
        title: sheet.title,
        detail: `Level ${sheet.level} sheet`,
        href: notificationHref("sheet"),
        createdAt: sheet.createdAt.toISOString(),
      })
    ),
    materials.map(
      (material): NotificationItem => ({
        id: material.id,
        kind: "material",
        title: material.title,
        detail: `Week ${material.week} · Level ${material.level}`,
        href: notificationHref("material"),
        createdAt: material.createdAt.toISOString(),
      })
    ),
    puzzles.map(
      (puzzle): NotificationItem => ({
        id: puzzle.id,
        kind: "puzzle",
        title: puzzle.title,
        detail: "Daily puzzle",
        href: notificationHref("puzzle"),
        // It may have been written days ago; for the member it began when its day did.
        createdAt: new Date(Math.max(+puzzle.createdAt, +todayStart)).toISOString(),
      })
    ),
    challenges.map(
      (duel): NotificationItem => ({
        id: duel.id,
        kind: "duel",
        title: `${duel.challenger.name} challenged you to a duel`,
        detail: `${DUEL_RULES[duel.mode].label}, ${duel.durationMinutes} min`,
        href: notificationHref("duel"),
        createdAt: duel.createdAt.toISOString(),
      })
    ),
  ]);

  return NextResponse.json({
    items,
    readKeys: readRows.map((row) => row.key),
  });
}

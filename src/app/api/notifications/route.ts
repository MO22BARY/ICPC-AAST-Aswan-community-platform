// src/app/api/notifications/route.ts
// The top-bar bell's feed: every sheet, daily puzzle and learning material of the
// last week. Read-only and open to any signed-in account — it writes nothing,
// because which of these rows a member has read lives in his browser.

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deriveSquadLevel } from "@/lib/squad-level";
import {
  MAX_NOTIFICATIONS,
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
  const [sheets, materials, puzzles, readRows] = await Promise.all([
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
    // The daily puzzle carries no level — every signed-in member sees it.
    prisma.dailyPuzzle.findMany({
      where: { createdAt: { gt: since } },
      orderBy: { createdAt: "desc" },
      take: MAX_NOTIFICATIONS,
      select: { id: true, title: true, date: true, createdAt: true },
    }),
    prisma.notificationRead
      .findMany({
        where: { userId: session.user.id },
        select: { key: true },
        orderBy: { readAt: "desc" },
        take: 100,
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
        detail: `Daily puzzle · ${puzzle.date}`,
        href: notificationHref("puzzle"),
        createdAt: puzzle.createdAt.toISOString(),
      })
    ),
  ]);

  return NextResponse.json({
    items,
    readKeys: readRows.map((row) => row.key),
  });
}

// src/app/api/notifications/route.ts
// The top-bar bell's feed: the announcements, sheets and learning materials of the last week,
// today's puzzle until it is solved, duel challenges still waiting for an answer, Champions
// League matches open to be played, the answer to a camp request, the reminder to send one, and
// which of them this account has already dismissed.
// Open to anybody signed in.

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { COMMUNITY } from "@/config/community";
import { authOptions } from "@/lib/auth";
import { CAMP_REGISTER_PATH, type CampReminder } from "@/lib/camp";
import { dueCampReminder, getCampCalendar } from "@/lib/camp-store";
import { DUEL_RULES } from "@/lib/duel-rules";
import { lobbyOpenSince } from "@/lib/duel-store";
import { prisma } from "@/lib/prisma";
import { formatCairoDay } from "@/lib/profile-fields";
import { cairoDateString, labDayRangeUtc } from "@/lib/server-time";
import { loadTrainingScope } from "@/lib/training-scope";
import {
  MAX_NOTIFICATIONS,
  MAX_STORED_READS,
  feedWindowStart,
  mergeNotifications,
  notificationHref,
  type NotificationItem,
} from "@/lib/notifications";

const DAY_MS = 86_400_000;

const REMINDER_TITLES: Record<CampReminder["stage"], (lastDay: string) => string> = {
  open: (lastDay) => `${COMMUNITY.season.name} is open. Register by ${lastDay}`,
  soon: (lastDay) => `${COMMUNITY.season.name} registration ends on ${lastDay}`,
  last: () => `Today is the last day to register for ${COMMUNITY.season.name}`,
};

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const since = feedWindowStart();
  const today = cairoDateString();
  const todayStart = labDayRangeUtc(today).start;

  // Cohort content is scoped exactly as /api/sheets and the learning hub scope it: an account
  // with no squad level is told about no sheet and no material, because none of it would be
  // his to open.
  const { parts, campOpensAt } = await loadTrainingScope(session.user.id);
  // What was prepared for the camp is news on the camp's first day, not on the day it was written.
  const newsAt = (row: { camp: boolean; createdAt: Date }) =>
    row.camp && campOpensAt && campOpensAt > row.createdAt ? campOpensAt : row.createdAt;
  const cohortWhere = {
    AND: [
      { OR: parts },
      { OR: [{ createdAt: { gt: since } }, ...(campOpensAt && campOpensAt > since ? [{ camp: true }] : [])] },
    ],
  };

  // Only the columns the panel shows are selected. A material row holds the MCQ
  // answer and a puzzle holds the correct option, and neither belongs in a feed
  // whose only job is to announce that something new exists.
  const now = new Date();
  const mine = { members: { some: { userId: session.user.id } } };
  const side = { select: { name: true, user: { select: { name: true } }, members: { select: { userId: true } } } };
  const [announcements, sheets, materials, puzzles, challenges, matches, campAnswer, reminder, readRows] = await Promise.all([
    prisma.announcement.findMany({
      where: { createdAt: { gt: since } },
      orderBy: { createdAt: "desc" },
      take: MAX_NOTIFICATIONS,
      select: { id: true, title: true, category: true, createdAt: true },
    }),
    prisma.sheet.findMany({
      where: cohortWhere,
      orderBy: { createdAt: "desc" },
      take: MAX_NOTIFICATIONS,
      select: { id: true, title: true, level: true, camp: true, createdAt: true },
    }),
    prisma.material.findMany({
      where: cohortWhere,
      orderBy: { createdAt: "desc" },
      take: MAX_NOTIFICATIONS,
      select: { id: true, title: true, week: true, level: true, camp: true, createdAt: true },
    }),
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
    prisma.championsMatch.findMany({
      where: {
        status: "SCHEDULED",
        playBy: { gt: now },
        edition: { calendarAt: { not: null } },
        OR: [{ home: mine }, { away: mine }],
      },
      orderBy: { playBy: "asc" },
      take: MAX_NOTIFICATIONS,
      select: { id: true, playBy: true, home: side, away: side, edition: { select: { roundDays: true } } },
    }),
    prisma.campRegistration.findFirst({
      where: { userId: session.user.id, status: { not: "PENDING" }, reviewedAt: { gt: since } },
      select: { id: true, status: true, reviewedAt: true },
    }),
    getCampCalendar().then((calendar) => dueCampReminder(session.user.id, calendar.settings, now)),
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
    announcements.map(
      (announcement): NotificationItem => ({
        id: announcement.id,
        kind: "announcement",
        title: announcement.title,
        detail: "Announcement",
        href: notificationHref("announcement"),
        createdAt: announcement.createdAt.toISOString(),
      })
    ),
    sheets.map(
      (sheet): NotificationItem => ({
        id: sheet.id,
        kind: "sheet",
        title: sheet.title,
        detail: `Level ${sheet.level} sheet`,
        href: notificationHref("sheet"),
        createdAt: newsAt(sheet).toISOString(),
      })
    ),
    materials.map(
      (material): NotificationItem => ({
        id: material.id,
        kind: "material",
        title: material.title,
        detail: `Week ${material.week} · Level ${material.level}`,
        href: notificationHref("material"),
        createdAt: newsAt(material).toISOString(),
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
    matches.flatMap((match): NotificationItem[] => {
      const playBy = match.playBy!;
      // A deadline is the end of a lab day, so the first matchday opens the day it is published.
      const opened = new Date(+playBy - (match.edition.roundDays + 1) * DAY_MS);
      // The matchdays after this one are on the calendar, but nobody has to play them yet.
      if (opened > now) return [];
      const rival = match.home.members.some((member) => member.userId === session.user.id)
        ? match.away
        : match.home;
      return [
        {
          id: match.id,
          kind: "match",
          // The deadline is the midnight that ends its day, so that day is the one to name.
          title: `Play ${rival.name ?? rival.user.name} by ${formatCairoDay(new Date(+playBy - 60_000))}`,
          detail: "Champions League",
          href: notificationHref("match"),
          createdAt: opened.toISOString(),
        },
      ];
    }),
    campAnswer
      ? [
          {
            // A second answer to the same request is news again.
            id: `${campAnswer.id}-${+campAnswer.reviewedAt!}`,
            kind: "camp",
            title:
              campAnswer.status === "ACCEPTED"
                ? `You are in ${COMMUNITY.season.name}. Join your group`
                : `Your ${COMMUNITY.season.name} request needs a change`,
            detail: COMMUNITY.season.name,
            href: notificationHref("camp"),
            createdAt: campAnswer.reviewedAt!.toISOString(),
          },
        ]
      : [],
    reminder
      ? [
          {
            id: reminder.id,
            kind: "camp",
            title: REMINDER_TITLES[reminder.stage](formatCairoDay(new Date(`${reminder.closesOn}T12:00:00Z`))),
            detail: COMMUNITY.season.name,
            href: CAMP_REGISTER_PATH,
            createdAt: reminder.since.toISOString(),
          },
        ]
      : [],
  ]);

  return NextResponse.json({
    items,
    readKeys: readRows.map((row) => row.key),
  });
}

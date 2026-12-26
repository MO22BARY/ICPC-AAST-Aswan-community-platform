// src/lib/attendance-day.ts
// The one training session a Cairo day has. Attendance and its XP hang on it.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { labDayRangeUtc } from "@/lib/server-time";

export function findSessionOfDay(db: Prisma.TransactionClient, date: string) {
  const { start, end } = labDayRangeUtc(date);
  return db.communitySession.findFirst({
    where: { date: { gte: start, lt: end } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });
}

/**
 * The day's session, opened now if it has none. Two staff members may ask for the first time
 * at the same moment: the second waits and gets the same one, since a second session would
 * pay everybody twice.
 */
export function openSessionOfDay(date: string, instructorId: string, title?: string | null) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`attendance:${date}`}))`;
    return (
      (await findSessionOfDay(tx, date)) ??
      tx.communitySession.create({
        data: {
          title: title || `Training Session — ${date}`,
          date: labDayRangeUtc(date).start,
          description: "Daily attendance session",
          instructorId,
        },
      })
    );
  });
}

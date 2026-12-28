// src/lib/attendance-day.ts
// The one training session a Cairo day has. Attendance and its XP hang on it.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { labDayRangeUtc } from "@/lib/server-time";

function findSessionOfDay(db: Prisma.TransactionClient, date: string) {
  const { start, end } = labDayRangeUtc(date);
  return db.communitySession.findFirst({
    where: { date: { gte: start, lt: end } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });
}

export interface AttendanceDay {
  isBootcamp: boolean;
  /** Something is saved already, so what the day pays is settled. */
  recorded: boolean;
  present: string[];
}

/** What the day already has. Looking opens nothing: a day gets its session on the first save. */
export async function readAttendanceDay(date: string): Promise<AttendanceDay> {
  const session = await findSessionOfDay(prisma, date);
  if (!session) return { isBootcamp: false, recorded: false, present: [] };
  const rows = await prisma.attendance.findMany({
    where: { sessionId: session.id },
    select: { userId: true, present: true },
  });
  return {
    isBootcamp: session.isBootcamp,
    recorded: rows.length > 0,
    present: rows.filter((row) => row.present).map((row) => row.userId),
  };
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

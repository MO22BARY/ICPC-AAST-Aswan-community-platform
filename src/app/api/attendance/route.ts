// src/app/api/attendance/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isCalendarDate, labDayRangeUtc } from "@/lib/server-time";
import { processSessionAttendanceBatch } from "@/lib/xp-engine";
import { canTakeAttendance, traineeWhere } from "@/lib/roles";

// A whole group (up to 200 trainees, several queries each) is written here, in
// retried chunks. Without an explicit ceiling this route runs on the platform
// default and a long save is killed mid-write, after some chunks already landed.
export const maxDuration = 300;

export async function GET() {
  return NextResponse.json({ error: "Use the admin attendance page to load sessions." }, { status: 405 });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Admins and the operations team record attendance.
    if (!canTakeAttendance(session.user.role)) {
      return NextResponse.json(
        { error: "Forbidden: Only admins and operations staff can log attendance." },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = (await req.json()) ?? {};
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
    const date =
      typeof body.date === "string" && isCalendarDate(body.date)
        ? body.date
        : null;
    const records = Array.isArray(body.records)
      ? body.records
      : [{ userId: body.userId, present: body.present }];
    // Only used when this date has no session yet — an existing session keeps its title.
    const title =
      typeof body.title === "string" && body.title.trim().length >= 3
        ? body.title.trim().slice(0, 120)
        : null;

    if (
      (!sessionId && !date) ||
      records.length === 0 ||
      records.some(
        (record: any) =>
          typeof record?.userId !== "string" || typeof record?.present !== "boolean"
      )
    ) {
      return NextResponse.json(
        { error: "Missing required fields: sessionId (or date) and attendance records." },
        { status: 400 }
      );
    }
    const recordUserIds = records.map((record: any) => record.userId as string);
    if (new Set(recordUserIds).size !== recordUserIds.length) {
      return NextResponse.json({ error: "Each trainee may appear only once per update." }, { status: 400 });
    }

    // The +30/+50 tier comes from the persisted session record, never from
    // the request body — clients must not be able to inflate bootcamp XP.
    let communitySession = sessionId
      ? await prisma.communitySession.findUnique({
          where: { id: sessionId },
          select: { id: true, title: true, isBootcamp: true },
        })
      : null;

    if (!communitySession && date) {
      // Room "take session" flow: resolve (or auto-create) the Cairo-day
      // training session, exactly like the admin attendance page does.
      const { start: dayStart, end: dayEnd } = labDayRangeUtc(date);
      // Two staff members may save the first group of a day at the same moment; the
      // second waits here and joins the session the first one opened.
      communitySession = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`attendance:${date}`}))`;
        const select = { id: true, title: true, isBootcamp: true } as const;
        const existing = await tx.communitySession.findFirst({
          where: { date: { gte: dayStart, lt: dayEnd } },
          orderBy: { date: "asc" },
          select,
        });
        return (
          existing ??
          tx.communitySession.create({
            data: {
              title: title || `Training Session — ${date}`,
              date: dayStart,
              description: "Daily attendance session",
              instructorId: session.user.id,
            },
            select,
          })
        );
      });
    }

    if (!communitySession) {
      return NextResponse.json({ error: "Community session not found." }, { status: 404 });
    }

    const userIds: string[] = recordUserIds;
    const trainees = await prisma.user.findMany({
      where: { AND: [{ id: { in: userIds } }, traineeWhere()] },
      select: { id: true },
    });
    if (trainees.length !== userIds.length) {
      const traineeIds = new Set(trainees.map((trainee) => trainee.id));
      const invalidUserIds = userIds.filter((userId) => !traineeIds.has(userId));
      return NextResponse.json(
        {
          error: "Attendance can only be recorded for existing trainees.",
          invalidUserIds,
        },
        { status: 400 }
      );
    }

    const { saved, failed } = await processSessionAttendanceBatch({
      // The date-only (room) flow has no sessionId from the client — the
      // resolved session row is the only valid key for the attendance write.
      sessionId: communitySession.id,
      sessionTitle: communitySession.title,
      records: records.map((record: any) => ({
        userId: record.userId,
        present: record.present,
      })),
      isBootcamp: communitySession.isBootcamp,
    });

    // A chunked write can be partly applied. If nothing landed, this is a plain
    // failure; otherwise say exactly how many trainees were not recorded.
    if (saved.length === 0 && failed.length > 0) {
      return NextResponse.json(
        {
          error: `Attendance was not recorded for ${failed.length} trainee${
            failed.length === 1 ? "" : "s"
          }. ${failed[0].error}`,
          saved: 0,
          failed,
        },
        { status: 500 }
      );
    }

    revalidatePath("/", "layout");
    revalidatePath("/admin/attendance");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    refreshStandings();

    return NextResponse.json({
      success: true,
      partial: failed.length > 0,
      message:
        failed.length > 0
          ? `Attendance saved for ${saved.length} of ${saved.length + failed.length} trainees — ${failed.length} not recorded.`
          : `Updated attendance for ${saved.length} trainee${saved.length === 1 ? "" : "s"}.`,
      data: saved,
      failed,
    });
  } catch (error: any) {
    console.error("Attendance API Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process attendance." },
      { status: 500 }
    );
  }
}

// Staff toggle: mark a session as a bootcamp (+50 XP tier) before any
// attendance has been recorded. Blocked afterwards because the XP engine
// derives reversal deltas from the attendance rows under a single tier.
export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!canTakeAttendance(session.user.role)) {
      return NextResponse.json(
        { error: "Forbidden: Only Admins and operations staff can change session settings." },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = (await req.json()) ?? {};
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
    if (!sessionId || typeof body.isBootcamp !== "boolean") {
      return NextResponse.json(
        { error: "Missing required fields: sessionId and isBootcamp." },
        { status: 400 }
      );
    }

    const communitySession = await prisma.communitySession.findUnique({
      where: { id: sessionId },
      select: { id: true },
    });
    if (!communitySession) {
      return NextResponse.json({ error: "Community session not found." }, { status: 404 });
    }

    const existingAttendance = await prisma.attendance.findFirst({
      where: { sessionId },
      select: { id: true },
    });
    if (existingAttendance) {
      return NextResponse.json(
        {
          error:
            "Attendance is already recorded for this session. The bootcamp flag can only be changed before the first save.",
        },
        { status: 409 }
      );
    }

    const updated = await prisma.communitySession.update({
      where: { id: sessionId },
      data: { isBootcamp: body.isBootcamp },
      select: { id: true, isBootcamp: true },
    });

    revalidatePath("/admin/attendance");
    return NextResponse.json({ success: true, isBootcamp: updated.isBootcamp });
  } catch (error: any) {
    console.error("Attendance session PATCH Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update the session." },
      { status: 500 }
    );
  }
}

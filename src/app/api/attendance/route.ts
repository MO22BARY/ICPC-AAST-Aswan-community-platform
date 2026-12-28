// src/app/api/attendance/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { openSessionOfDay, readAttendanceDay } from "@/lib/attendance-day";
import { cairoDateString, isCalendarDate } from "@/lib/server-time";
import { processSessionAttendanceBatch } from "@/lib/xp-engine";
import { canTakeAttendance, traineeWhere } from "@/lib/roles";

// A whole group (up to 200 trainees, several queries each) is written here, in
// retried chunks. Without an explicit ceiling this route runs on the platform
// default and a long save is killed mid-write, after some chunks already landed.
export const maxDuration = 300;

/** GET /api/attendance?date=YYYY-MM-DD -> what that Cairo day already has. */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canTakeAttendance(session.user.role)) {
    return NextResponse.json({ error: "Forbidden: Only admins and operations staff can read attendance." }, { status: 403 });
  }
  const date = req.nextUrl.searchParams.get("date") ?? "";
  if (!isCalendarDate(date)) return NextResponse.json({ error: "Choose a day." }, { status: 400 });
  return NextResponse.json(await readAttendanceDay(date));
}

/** A day attendance can be kept for: a real one that has already come. */
const day = z
  .string()
  .refine(isCalendarDate, "Choose a day.")
  .refine((date) => date <= cairoDateString(), "That day has not come yet.");

const attendanceSchema = z.object({
  date: day,
  // Only used when this day has no session yet — an existing session keeps its title.
  title: z.string().trim().max(120).optional(),
  records: z
    // Without `present` the name was on the list but not touched, so its row stays as it is.
    .array(z.object({ userId: z.string().min(1), present: z.boolean().optional() }))
    .min(1, "There is nobody to save.")
    .refine(
      (records) => new Set(records.map((record) => record.userId)).size === records.length,
      "Each trainee may appear only once per update."
    ),
});

const sessionSchema = z.object({ date: day, isBootcamp: z.boolean() });

/** POST /api/attendance -> saves who was present that day, opening the day's session if it has none. */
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

    const parsed = attendanceSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }
    const { date, title, records } = parsed.data;

    const userIds = records.map((record) => record.userId);
    const trainees = await prisma.user.findMany({
      where: { AND: [{ id: { in: userIds } }, traineeWhere()] },
      select: { id: true },
    });
    if (trainees.length !== userIds.length) {
      return NextResponse.json(
        { error: "The list of trainees has changed. Reload the page and save again." },
        { status: 400 }
      );
    }

    // The +30/+50 tier comes from the persisted session record, never from
    // the request body — clients must not be able to inflate bootcamp XP.
    const communitySession = await openSessionOfDay(date, session.user.id, title);

    const { saved, failed } = await processSessionAttendanceBatch({
      sessionId: communitySession.id,
      sessionTitle: communitySession.title,
      records,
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
  } catch (error) {
    console.error("Attendance API Error:", error);
    return NextResponse.json(
      { error: "Attendance could not be saved. Please try again." },
      { status: 500 }
    );
  }
}

// Staff toggle: mark a day as a bootcamp (+50 XP tier) before any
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

    const parsed = sessionSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }
    const { date, isBootcamp } = parsed.data;

    const { id } = await openSessionOfDay(date, session.user.id);
    const existingAttendance = await prisma.attendance.findFirst({
      where: { sessionId: id },
      select: { id: true },
    });
    if (existingAttendance) {
      return NextResponse.json(
        {
          error:
            "Attendance is already recorded for this day. The bootcamp flag can only be changed before the first save.",
        },
        { status: 409 }
      );
    }

    await prisma.communitySession.update({ where: { id }, data: { isBootcamp } });

    revalidatePath("/admin/attendance");
    return NextResponse.json({ success: true, isBootcamp });
  } catch (error) {
    console.error("Attendance session PATCH Error:", error);
    return NextResponse.json(
      { error: "The session could not be updated. Please try again." },
      { status: 500 }
    );
  }
}

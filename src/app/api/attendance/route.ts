// src/app/api/attendance/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { processSessionAttendanceBatch } from "@/lib/xp-engine";

export async function GET() {
  return NextResponse.json({ error: "Use the admin attendance page to load sessions." }, { status: 405 });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only ADMIN can record attendance
    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Only Admins can log attendance." },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
    const records = Array.isArray(body.records)
      ? body.records
      : [{ userId: body.userId, present: body.present, activeInSession: body.activeInSession }];
    const isBootcamp = body.isBootcamp === true;

    if (
      !sessionId ||
      records.length === 0 ||
      records.some(
        (record: any) =>
          typeof record?.userId !== "string" || typeof record?.present !== "boolean"
      )
    ) {
      return NextResponse.json(
        { error: "Missing required fields: sessionId and attendance records." },
        { status: 400 }
      );
    }
    const recordUserIds = records.map((record: any) => record.userId as string);
    if (new Set(recordUserIds).size !== recordUserIds.length) {
      return NextResponse.json({ error: "Each trainee may appear only once per update." }, { status: 400 });
    }

    const communitySession = await prisma.communitySession.findUnique({
      where: { id: sessionId },
      select: { id: true, title: true },
    });
    if (!communitySession) {
      return NextResponse.json({ error: "Community session not found." }, { status: 404 });
    }

    const userIds: string[] = recordUserIds;
    const trainees = await prisma.user.findMany({
      where: { id: { in: userIds }, role: "TRAINEE" },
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

    const result = await processSessionAttendanceBatch({
      sessionId,
      sessionTitle: communitySession.title,
      records: records.map((record: any) => ({
        userId: record.userId,
        present: record.present,
        activeInSession: record.activeInSession === true,
      })),
      isBootcamp,
    });

    revalidatePath("/", "layout");
    revalidatePath("/dashboard/admin");
    revalidatePath("/admin/attendance");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    revalidatePath("/scoreboard");

    return NextResponse.json({
      success: true,
      message: `Updated attendance for ${result.length} trainee${result.length === 1 ? "" : "s"}.`,
      data: result,
    });
  } catch (error: any) {
    console.error("Attendance API Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process attendance." },
      { status: 500 }
    );
  }
}

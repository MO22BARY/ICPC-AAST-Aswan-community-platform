// src/app/api/attendance/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { processSessionAttendance } from "@/lib/xp-engine";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    message: "Attendance API is online. Use POST to record attendance with session and trainee IDs.",
  });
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

    const body = await req.json();
    const {
      sessionId,
      sessionTitle = "Community Training Session",
      userId,
      present,
      activeInSession = false,
      isBootcamp = false,
    } = body;

    if (!sessionId || !userId || typeof present !== "boolean") {
      return NextResponse.json(
        { error: "Missing required fields: sessionId, userId, present." },
        { status: 400 }
      );
    }

    const result = await processSessionAttendance({
      sessionId,
      sessionTitle,
      userId,
      present,
      activeInSession,
      isBootcamp,
    });

    revalidatePath("/", "layout");
    revalidatePath("/dashboard/admin");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    revalidatePath("/scoreboard");

    return NextResponse.json({
      success: true,
      message: present
        ? `Recorded attendance for user: +${isBootcamp ? 50 : 30}${
            activeInSession ? " +5 (Active)" : ""
          } XP awarded.`
        : "Updated to absent: Points deducted atomically.",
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

// src/app/api/sheets/[id]/progress/route.ts
// GET /api/sheets/[id]/progress?userId=... — Admin and Scientific.
// Returns which of the sheet's tasks the given trainee has marked solved, so
// the coach's mark-solve panel can show the right checkboxes.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManage(session.user.role, "sheets")) {
    return NextResponse.json({ error: "Forbidden — Admin and Scientific only" }, { status: 403 });
  }

  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  const rows = await prisma.taskProgress.findMany({
    where: {
      userId,
      isCompleted: true,
      task: { sheetId: params.id },
    },
    select: { taskId: true },
  });

  return NextResponse.json({ completedTaskIds: rows.map((row) => row.taskId) });
}

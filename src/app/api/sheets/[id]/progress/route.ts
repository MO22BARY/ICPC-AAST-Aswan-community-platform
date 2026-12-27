// src/app/api/sheets/[id]/progress/route.ts
// GET /api/sheets/[id]/progress?userId=... — Admin and Scientific.
// Which of the sheet's problems this trainee has solved, so the coach's panel shows the
// same marks the trainee sees: a coach's tick, or a solve Codeforces itself reported.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Platform } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManage(session.user.role, "sheets")) {
    return NextResponse.json({ error: "Forbidden — Admin and Scientific only" }, { status: 403 });
  }

  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  const tasks = await prisma.task.findMany({
    where: { sheetId: params.id },
    select: {
      id: true,
      platform: true,
      problemUrl: true,
      progress: { where: { userId, isCompleted: true }, select: { id: true } },
    },
  });
  const problemOf = new Map(
    tasks.flatMap((task) => {
      const problemId = task.platform === Platform.CODEFORCES && buildProblemIdFromUrl(task.problemUrl);
      return problemId ? [[task.id, problemId] as const] : [];
    })
  );
  const solves = await prisma.submission.findMany({
    where: { userId, problemId: { in: [...problemOf.values()] } },
    select: { problemId: true },
  });
  const solved = new Set(solves.map((solve) => solve.problemId));

  return NextResponse.json({
    completedTaskIds: tasks
      .filter((task) =>
        task.platform === Platform.CODEFORCES
          ? solved.has(problemOf.get(task.id) ?? "")
          : task.progress.length > 0
      )
      .map((task) => task.id),
  });
}

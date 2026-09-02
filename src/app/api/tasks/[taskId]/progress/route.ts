// src/app/api/tasks/[taskId]/progress/route.ts
// Manual completion toggle — mirrors what WorkspaceContext.markTaskDone() calls.
// Kept separate from Submission-driven auto-completion so mentors/trainees can
// mark a task done even when it isn't auto-matched to a synced CF submission.

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Platform, Role } from "@prisma/client";

const bodySchema = z.object({ isCompleted: z.boolean() });

export async function PATCH(request: NextRequest, { params }: { params: { taskId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const task = await prisma.task.findUnique({
    where: { id: params.taskId },
    include: {
      sheet: {
        select: {
          visibility: true,
          squadId: true,
          squad: { select: { mentorId: true } },
        },
      },
    },
  });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  // If task belongs to a SQUAD sheet, ensure the user has access to that squad
  if (task.sheet.visibility === "SQUAD") {
    const isOwnerMentor = session.user.role === Role.MENTOR && task.sheet.squad?.mentorId === session.user.id;
    const isMemberTrainee = session.user.squadId === task.sheet.squadId;
    const isAdmin = session.user.role === Role.ADMIN;

    if (!isAdmin && !isOwnerMentor && !isMemberTrainee) {
      return NextResponse.json(
        { error: "Forbidden — you do not have access to this squad task" },
        { status: 403 }
      );
    }
  }

  // Codeforces tasks are auto-tracked: "solved" is derived from a real, synced
  // AC submission (see /api/sheets), never from a manual click. Block it here
  // too so this can't be bypassed by calling the API directly.
  if (task.platform === Platform.CODEFORCES) {
    return NextResponse.json(
      { error: "Codeforces tasks are marked done automatically once you solve them on Codeforces — solve it there, then re-sync your handle." },
      { status: 400 }
    );
  }

  const progress = await prisma.taskProgress.upsert({
    where: { userId_taskId: { userId: session.user.id, taskId: task.id } },
    update: {
      isCompleted: parsed.data.isCompleted,
      completedAt: parsed.data.isCompleted ? new Date() : null,
    },
    create: {
      userId: session.user.id,
      taskId: task.id,
      isCompleted: parsed.data.isCompleted,
      completedAt: parsed.data.isCompleted ? new Date() : null,
    },
  });

  return NextResponse.json({ progress });
}

// src/lib/services/sheetService.ts
// Unified Curriculum & Codeforces Sheets Data Access Service
// Single Source of Truth for Admin, Trainer, and Trainee queries.

import { prisma } from "@/lib/prisma";
import { Visibility, Platform } from "@prisma/client";
import { buildProblemIdFromUrl } from "@/lib/codeforces";

/**
 * Fetch all sheets for Admin view (Global and Squad-scoped).
 */
export async function getAllSheets() {
  return prisma.sheet.findMany({
    include: {
      tasks: { orderBy: { order: "asc" } },
      squad: { select: { id: true, name: true } },
    },
    orderBy: [{ level: "asc" }, { createdAt: "desc" }],
  });
}

/**
 * Fetch sheets for a specific user, automatically checking Codeforces submissions
 * and progress completion status.
 */
export async function getSheetsForUser(userId: string, squadId?: string | null) {
  const [globalSheets, squadSheets, solvedCfProblemIds] = await Promise.all([
    prisma.sheet.findMany({
      where: { visibility: Visibility.GLOBAL },
      include: {
        tasks: {
          include: { progress: { where: { userId } } },
          orderBy: { order: "asc" },
        },
      },
      orderBy: [{ level: "asc" }, { createdAt: "asc" }],
    }),
    squadId
      ? prisma.sheet.findMany({
          where: { visibility: Visibility.SQUAD, squadId },
          include: {
            tasks: {
              include: { progress: { where: { userId } } },
              orderBy: { order: "asc" },
            },
          },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    prisma.submission
      .findMany({
        where: { userId, platform: Platform.CODEFORCES },
        select: { problemId: true },
      })
      .then((rows) => new Set(rows.map((r) => r.problemId))),
  ]);

  const serialize = (sheets: typeof globalSheets, source: "GLOBAL" | "SQUAD") =>
    sheets.map((sheet) => ({
      id: sheet.id,
      title: sheet.title,
      description: sheet.description,
      source,
      level: sheet.level,
      tasks: sheet.tasks.map((task) => {
        if (task.platform === Platform.CODEFORCES) {
          const problemId = buildProblemIdFromUrl(task.problemUrl);
          return {
            id: task.id,
            title: task.title,
            problemUrl: task.problemUrl,
            platform: task.platform,
            rating: task.rating,
            isCompleted: problemId ? solvedCfProblemIds.has(problemId) : false,
            autoTracked: true,
          };
        }
        return {
          id: task.id,
          title: task.title,
          problemUrl: task.problemUrl,
          platform: task.platform,
          rating: task.rating,
          isCompleted: task.progress[0]?.isCompleted ?? false,
          autoTracked: false,
        };
      }),
    }));

  return {
    global: serialize(globalSheets, "GLOBAL"),
    squad: serialize(squadSheets, "SQUAD"),
  };
}

/**
 * Create a new sheet with embedded problem tasks.
 */
export async function createSheet(data: {
  title: string;
  description?: string;
  visibility: Visibility;
  level?: number;
  squadId?: string;
  createdById: string;
  tasks?: {
    title: string;
    problemUrl: string;
    platform: Platform;
    rating?: number;
  }[];
}) {
  return prisma.sheet.create({
    data: {
      title: data.title,
      description: data.description,
      visibility: data.visibility,
      level: data.level,
      squadId: data.squadId,
      createdById: data.createdById,
      tasks: data.tasks && data.tasks.length > 0
        ? {
            create: data.tasks.map((t, index) => ({
              title: t.title,
              problemUrl: t.problemUrl,
              platform: t.platform,
              rating: t.rating,
              order: index,
            })),
          }
        : undefined,
    },
    include: { tasks: true, squad: true },
  });
}

/**
 * Delete a sheet by ID.
 */
export async function deleteSheet(id: string) {
  return prisma.sheet.delete({
    where: { id },
  });
}

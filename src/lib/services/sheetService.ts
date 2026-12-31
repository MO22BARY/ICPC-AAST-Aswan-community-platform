// src/lib/services/sheetService.ts
// Admin-side data access for curriculum sheets. Trainee reads go through
// /api/sheets, which filters sheets down to the trainee's own.

import { prisma } from "@/lib/prisma";

/**
 * Fetch every sheet for the Admin view: the camp's first, ordered by level.
 */
export async function getAllSheets() {
  return prisma.sheet.findMany({
    include: {
      tasks: { orderBy: { order: "asc" } },
    },
    orderBy: [{ camp: "desc" }, { level: "asc" }, { createdAt: "desc" }],
  });
}

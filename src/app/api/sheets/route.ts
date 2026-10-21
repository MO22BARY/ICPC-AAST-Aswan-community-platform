// src/app/api/sheets/route.ts
// Powers WorkspaceContext.fetchSheets(). A trainee sees ONLY the sheets tagged
// with their own derived level (from their squad name, e.g. "L1 sat" -> 1) —
// solving a problem from any other level's sheet never touches their XP.
// Admins see every sheet.

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role, Platform, XpType } from "@prisma/client";
import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { deriveSquadLevel, isAuthorableLevel } from "@/lib/squad-level";
import { codeforcesUrlFromDescription } from "@/lib/sheet-link";

const SHEET_XP_TYPES: XpType[] = ["SHEET_REGULAR", "SHEET_CHALLENGE", "SHEET_COMPLETION"];

// GET /api/sheets
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;
  const isAdmin = session.user.role === Role.ADMIN;

  // A trainee's level is inferred from their squad name — the same rule the
  // scoreboard uses. No squad / no level marker means no visible sheets.
  const squad =
    !isAdmin && session.user.squadId
      ? await prisma.squad.findUnique({
          where: { id: session.user.squadId },
          select: { name: true },
        })
      : null;
  const traineeLevel = isAdmin ? null : deriveSquadLevel(squad?.name);

  // A trainee with no derivable level sees nothing; the where-clause below
  // matches no row in that case.
  const sheetsWhere = isAdmin
    ? {}
    : traineeLevel === null
      ? { id: "__no_visible_sheets__" }
      : { level: traineeLevel };

  const [levelSheets, solvedCfProblemIds, sheetXpRows] = await Promise.all([
    prisma.sheet.findMany({
      where: sheetsWhere,
      include: { tasks: { include: { progress: { where: { userId } } }, orderBy: { order: "asc" } } },
      orderBy: [{ level: "asc" }, { createdAt: "asc" }],
    }),
    // The trainee's real, synced Codeforces AC submissions — the single source of
    // truth for whether a CODEFORCES task is "solved". A task is NEVER manually
    // markable as done when it links to Codeforces; it flips automatically the
    // moment the matching problemId shows up here (synced by /api/handles on
    // link, and refreshed daily by the cron job).
    prisma.submission
      .findMany({
        where: { userId, platform: Platform.CODEFORCES },
        select: { problemId: true },
      })
      .then((rows) => new Set(rows.map((r) => r.problemId))),
    // Ledger rows carry the sheet id inside their reason key (`[sheet:<id> ...]`),
    // so per-sheet XP comes straight from what was actually paid — not from a
    // count multiplied by the current XP config, which drifts after any rebalance.
    prisma.xpTransaction.findMany({
      where: { userId, type: { in: SHEET_XP_TYPES } },
      select: { amount: true, reason: true },
    }),
  ]);

  const xpEarnedBySheet = new Map<string, number>();
  for (const sheet of levelSheets) {
    const marker = `[sheet:${sheet.id}`;
    const total = sheetXpRows
      .filter((row) => row.reason.includes(marker))
      .reduce((sum, row) => sum + row.amount, 0);
    if (total !== 0) xpEarnedBySheet.set(sheet.id, total);
  }

  const sheets = levelSheets.map((sheet) => ({
    id: sheet.id,
    title: sheet.title,
    level: sheet.level,
    // Lets trainees jump straight to the sheet on Codeforces ("Open Sheet" button).
    sheetUrl: codeforcesUrlFromDescription(sheet.description),
    xpEarned: xpEarnedBySheet.get(sheet.id) ?? 0,
    tasks: sheet.tasks.map((task) => {
      if (task.platform === Platform.CODEFORCES) {
        const problemId = buildProblemIdFromUrl(task.problemUrl);
        return {
          id: task.id,
          title: task.title,
          problemUrl: task.problemUrl,
          platform: task.platform,
          rating: task.rating,
          // Auto-derived from real Codeforces submissions — solving it on CF is
          // what marks it done, not a manual click.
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

  return NextResponse.json({ sheets });
}

const createSheetSchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  level: z.number().refine(isAuthorableLevel, "Level must be 1 or 2"),
  tasks: z
    .array(
      z.object({
        title: z.string().min(1),
        problemUrl: z.string().url(),
        platform: z.enum(["CODEFORCES", "VJUDGE", "INTERNAL"]),
        rating: z.number().int().optional(),
      })
    )
    .default([]),
});

// POST /api/sheets — Admin only. Every sheet is tagged with the level it belongs to.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Only Admins can create sheets" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSheetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;

  for (const t of data.tasks) {
    if (t.platform === "CODEFORCES" && !buildProblemIdFromUrl(t.problemUrl)) {
      return NextResponse.json(
        {
          error: `Task "${t.title}" has an invalid Codeforces URL: "${t.problemUrl}". Please use a valid Codeforces problem URL (e.g. https://codeforces.com/problemset/problem/4/A).`,
        },
        { status: 400 }
      );
    }
  }

  const sheet = await prisma.sheet.create({
    data: {
      title: data.title,
      description: data.description,
      level: data.level,
      createdById: session.user.id,
      tasks: {
        create: data.tasks.map((t, index) => ({
          title: t.title,
          problemUrl: t.problemUrl,
          platform: t.platform,
          rating: t.rating,
          order: index,
        })),
      },
    },
    include: { tasks: true },
  });

  revalidatePath("/", "layout");
  revalidatePath("/trainee/roadmap");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  revalidatePath("/scoreboard");

  return NextResponse.json({ sheet }, { status: 201 });
}

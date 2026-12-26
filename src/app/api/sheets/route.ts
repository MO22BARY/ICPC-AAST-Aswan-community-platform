// src/app/api/sheets/route.ts
// Powers WorkspaceContext.fetchSheets(). The workspace is a trainee surface, so
// it shows ONLY the sheets tagged with the viewer's own derived level (from their
// squad name, e.g. "L1 sat" -> 1) — solving a problem from any other level's
// sheet never touches their XP. Being an admin is not a reason to see all levels:
// an admin who trains in Lvl 2 sees level 2, and the sheet managers read their
// full list straight from the database on the admin page.

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Platform, XpType } from "@prisma/client";
import { canManage } from "@/lib/roles";
import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { deriveSquadLevel, isAuthorableLevel } from "@/lib/squad-level";
import { codeforcesUrlFromDescription } from "@/lib/sheet-link";
import { isHttpUrl } from "@/lib/safe-url";

const SHEET_XP_TYPES: XpType[] = ["SHEET_REGULAR", "SHEET_CHALLENGE", "SHEET_COMPLETION"];

// GET /api/sheets
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;

  // The level comes from the viewer's own squad name — the same rule the
  // scoreboard and the solve sync use. Read back from the database, because the
  // squad in the token is whatever it was when they last signed in.
  const viewer = await prisma.user.findUnique({
    where: { id: userId },
    select: { squad: { select: { name: true } } },
  });
  const viewerLevel = deriveSquadLevel(viewer?.squad?.name);

  // No squad, or a squad name with no level marker, means no visible sheets; the
  // where-clause below matches no row in that case.
  const sheetsWhere = viewerLevel === null ? { id: "__no_visible_sheets__" } : { level: viewerLevel };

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
  title: z.string().trim().min(2).max(120),
  description: z.string().max(500).optional(),
  level: z.number().refine(isAuthorableLevel, "Level must be 1 or 2"),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        problemUrl: z.string().url().refine(isHttpUrl, "Problem URL must be an http(s) link."),
        platform: z.enum(["CODEFORCES", "VJUDGE", "INTERNAL"]),
        rating: z.number().int().optional(),
      })
    )
    .default([]),
});

// POST /api/sheets — Admin and Scientific. Every sheet is tagged with the level it belongs to.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManage(session.user.role, "sheets")) {
    return NextResponse.json({ error: "Only Admin and Scientific may create sheets" }, { status: 403 });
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
  refreshStandings();

  return NextResponse.json({ sheet }, { status: 201 });
}

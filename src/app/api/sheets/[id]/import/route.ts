// src/app/api/sheets/[id]/import/route.ts
// POST /api/sheets/[id]/import — Admin and Scientific.
// Body: { url: "https://codeforces.com/contest/<id>" }, or a gym's or a group contest's address.
// Reads the contest's problem list through the signed Codeforces API and appends it. A
// group's problems are INTERNAL tasks, ticked by the signed contest.status pass in the solve
// sync; public ones are CODEFORCES tasks, ticked from the trainee's own submissions.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Platform } from "@prisma/client";
import { canManage } from "@/lib/roles";
import { checkRateLimit } from "@/lib/rate-limit";
import { fetchSheetProblems } from "@/lib/cf-sheet-import";
import { codeforcesUrlFromDescription, parseContestLink } from "@/lib/sheet-link";

// When contest.problems cannot see a private group contest this import falls
// back to paging contest.status — up to 20 spaced requests. The function has to
// outlive that paging or the import dies mid-read with nothing written.
export const maxDuration = 300;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManage(session.user.role, "sheets")) {
    return NextResponse.json(
      { error: "Forbidden — Admin or Scientific privileges required to import sheets" },
      { status: 403 }
    );
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Sheet ID is required" }, { status: 400 });
  }

  // One import pages Codeforces up to twenty times; a tight loop would spend the
  // community's request budget in seconds.
  const importLimit = checkRateLimit(`sheet-import:${session.user.id}`, 3, 60_000);
  if (!importLimit.ok) {
    return NextResponse.json(
      { error: `Import is cooling down — try again in ${importLimit.retryAfterSeconds}s.` },
      { status: 429, headers: { "Retry-After": String(importLimit.retryAfterSeconds) } }
    );
  }

  let url = "";
  try {
    const body = await request.json();
    url = typeof body?.url === "string" ? body.url.trim() : "";
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const contest = parseContestLink(url);
  if (!contest) {
    return NextResponse.json(
      { error: "Paste the link of a Codeforces contest, gym or group contest." },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.sheet.findUnique({
      where: { id },
      include: { tasks: { select: { problemUrl: true, order: true }, orderBy: { order: "desc" } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Sheet not found" }, { status: 404 });
    }

    let problems;
    try {
      problems = await fetchSheetProblems(contest);
    } catch (err) {
      return NextResponse.json(
        { error: `Could not read the contest problems: ${err instanceof Error ? err.message : "unknown error"}` },
        { status: 502 }
      );
    }

    if (problems.length === 0) {
      return NextResponse.json(
        { error: "No problems found in that contest — check the link or that the contest is visible." },
        { status: 422 }
      );
    }

    const already = new Set(existing.tasks.map((t) => t.problemUrl));
    let nextOrder = (existing.tasks[0]?.order ?? 0) + 1;

    const toCreate = problems
      .filter((p) => !already.has(p.url))
      .map((p) => ({
        sheetId: id,
        title: p.title,
        problemUrl: p.url,
        platform: contest.inGroup ? Platform.INTERNAL : Platform.CODEFORCES,
        rating: p.rating,
        order: nextOrder++,
      }));

    // If this sheet has no Codeforces link stored yet, attach the imported
    // one to the description (same convention as the create form) so the
    // "Open Sheet on Codeforces" button appears after this import.
    if (!codeforcesUrlFromDescription(existing.description)) {
      await prisma.sheet.update({
        where: { id },
        data: {
          description: existing.description?.trim()
            ? `${existing.description.trim()}\n\nCodeforces Sheet: ${url}`
            : `Codeforces Sheet: ${url}`,
        },
      });
    }

    await prisma.task.createMany({ data: toCreate });
    const createdTasks = await prisma.task.findMany({
      where: { sheetId: id, problemUrl: { in: toCreate.map((t) => t.problemUrl) } },
      select: { id: true, title: true, problemUrl: true, platform: true, rating: true, order: true },
      orderBy: { order: "asc" },
    });

    revalidatePath("/", "layout");
    revalidatePath("/trainee/roadmap");
    revalidatePath("/admin");
    revalidatePath("/trainee");

    return NextResponse.json({
      success: true,
      imported: toCreate.length,
      skipped: problems.length - toCreate.length,
      total: problems.length,
      tasks: createdTasks,
    });
  } catch (error) {
    console.error("Error importing a sheet:", error);
    return NextResponse.json({ error: "Failed to import sheet problems" }, { status: 500 });
  }
}

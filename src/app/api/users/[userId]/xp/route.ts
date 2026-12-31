// src/app/api/users/[userId]/xp/route.ts
// One trainee's XP ledger to read, and a manual correction to it for staff. The amount is never written
// straight onto User: it goes through the XP ledger, so the scoreboard
// breakdown, the audit trail, and the atomic increment all stay truthful.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isTrainee, canManage } from "@/lib/roles";
import { executeXpTransaction } from "@/lib/xp-engine";
import { campOpensAt } from "@/lib/training-scope";
import { XP_HISTORY_PAGE, xpHistoryRow } from "@/lib/xp-history";

const MAX_ADJUSTMENT = 1000;

const xpAdjustmentSchema = z.object({
  amount: z
    .number()
    .int("Enter a whole number of XP.")
    .refine((value) => value !== 0, "Enter a non-zero XP change.")
    .refine(
      (value) => Math.abs(value) <= MAX_ADJUSTMENT,
      `One adjustment is limited to ${MAX_ADJUSTMENT} XP.`
    ),
  reason: z
    .string()
    .trim()
    .min(3, "Say why — the reason is stored in the XP ledger.")
    .max(200, "Keep the reason under 200 characters."),
});

// GET /api/users/[userId]/xp?after=<id of the last row seen> -> newest first. Your own, or
// anybody's for the staff who handle XP.
export async function GET(request: NextRequest, props: { params: Promise<{ userId: string }> }) {
  const { userId } = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const handlesXp = canManage(session.user.role, "xp");
  if (userId !== session.user.id && !handlesXp) {
    return NextResponse.json({ error: "This XP history is private." }, { status: 403 });
  }

  const after = request.nextUrl.searchParams.get("after");
  const [campStart, rows] = await Promise.all([
    campOpensAt(),
    prisma.xpTransaction.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: XP_HISTORY_PAGE + 1,
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
      select: { id: true, amount: true, type: true, reason: true, pastSeason: true, createdAt: true },
    }),
  ]);
  return NextResponse.json({
    rows: rows.slice(0, XP_HISTORY_PAGE).map((row) => xpHistoryRow(row, handlesXp, campStart)),
    hasMore: rows.length > XP_HISTORY_PAGE,
  });
}

// POST /api/users/[userId]/xp -> { amount, reason }
export async function POST(request: NextRequest, props: { params: Promise<{ userId: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "xp")) {
    return NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });
  }

  // Staff who train in a group are ranked with it, so somebody else decides their XP.
  if (params.userId === session.user.id) {
    return NextResponse.json({ error: "You cannot adjust your own XP." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = xpAdjustmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const target = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { id: true, name: true, role: true, squadId: true, totalXp: true },
  });
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  if (!isTrainee(target)) {
    return NextResponse.json(
      { error: "XP adjustments are for trainees only." },
      { status: 400 }
    );
  }

  const { amount, reason } = parsed.data;
  if (target.totalXp + amount < 0) {
    return NextResponse.json(
      { error: `${target.name} has ${target.totalXp} XP, so no more than that can be taken.` },
      { status: 400 }
    );
  }
  const { transaction, user } = await executeXpTransaction({
    userId: target.id,
    amount,
    type: "MANUAL_ADJUSTMENT",
    reason: `Manual adjustment by ${session.user.name || "admin"} for ${target.name}: "${reason}" (${
      amount > 0 ? "+" : ""
    }${amount} XP)`,
  });

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  refreshStandings();

  return NextResponse.json({ ok: true, totalXp: user.totalXp, transactionId: transaction.id });
}

// src/app/api/attention/route.ts
// The sidebar's "Pay attention" block: one upcoming contest or deadline with a
// live countdown. Every member reads it; only the roles that run the competitive
// calendar — Admin and Scientific — write it.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";
import { isHttpUrl } from "@/lib/safe-url";

export const dynamic = "force-dynamic";

/** The sidebar is a heads-up, not a calendar, so it never draws more than this.
 * A local const, not an export: Next rejects extra named exports from a route file. */
const MAX_SIDEBAR_ITEMS = 3;

// An empty text input arrives as "" — treated as "no link / no note" rather than
// a validation failure, and never stored as an empty string.
const optionalUrl = (max: number, message: string) =>
  z.preprocess(
    (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined),
    z.string().max(max).refine(isHttpUrl, message).optional()
  );

const optionalText = (max: number) =>
  z.preprocess(
    (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined),
    z.string().max(max).optional()
  );

const attentionSchema = z.object({
  label: z.string().trim().min(2).max(40).default("Before contest"),
  title: z.string().trim().min(2, "A title is required").max(120),
  url: optionalUrl(500, "The link must be a full URL"),
  startsAt: z.coerce.date({ required_error: "A start time is required" }),
  note: optionalText(120),
  isActive: z.boolean().optional(),
});

// GET /api/attention -> the rows to count down to. Pass ?all=1 for the whole list,
// including the hidden and finished ones, which is what the editor needs (staff only).
export async function GET(request: NextRequest) {
  const wantsAll = new URL(request.url).searchParams.get("all") === "1";
  let showAll = false;
  if (wantsAll) {
    const session = await getServerSession(authOptions);
    showAll = canManage(session?.user.role, "attention");
  }

  const items = await prisma.attentionItem.findMany({
    where: showAll ? {} : { isActive: true, startsAt: { gt: new Date() } },
    orderBy: { startsAt: "asc" },
    take: showAll ? undefined : MAX_SIDEBAR_ITEMS,
  });

  return NextResponse.json({ items });
}

// POST /api/attention -> add a row (Admin and Scientific)
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "attention")) {
    return NextResponse.json({ error: "Forbidden — Admin and Scientific only" }, { status: 403 });
  }

  const parsed = attentionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const item = await prisma.attentionItem.create({ data: parsed.data });

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, item }, { status: 201 });
}

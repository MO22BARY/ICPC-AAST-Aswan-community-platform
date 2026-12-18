// src/app/api/attention/[id]/route.ts
// Edit or remove one "Pay attention" row. Admin and Scientific only — the same
// two roles the sidebar card is written by.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";
import { isHttpUrl } from "@/lib/safe-url";

export const dynamic = "force-dynamic";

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

// `.nullable()` so clearing the link or the note actually clears the column instead
// of leaving the old value behind.
const attentionUpdateSchema = z.object({
  label: z.string().trim().min(2).max(40).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  url: optionalUrl(500, "The link must be a full URL").nullable(),
  startsAt: z.coerce.date({ required_error: "A start time is required" }).optional(),
  note: optionalText(120).nullable(),
  isActive: z.boolean().optional(),
});

async function forbidden() {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "attention")) {
    return NextResponse.json({ error: "Forbidden — Admin and Scientific only" }, { status: 403 });
  }
  return null;
}

function revalidate() {
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
}

// PATCH /api/attention/[id]
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await forbidden();
  if (denied) return denied;

  const { id } = await params;
  const parsed = attentionUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const item = await prisma.attentionItem
    .update({ where: { id }, data: parsed.data })
    .catch((err: unknown) => {
      // P2025 = the row is gone, so answer 404 rather than a raw 500.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return null;
      throw err;
    });

  if (!item) return NextResponse.json({ error: "Attention item not found." }, { status: 404 });

  revalidate();
  return NextResponse.json({ success: true, item });
}

// DELETE /api/attention/[id]
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await forbidden();
  if (denied) return denied;

  const { id } = await params;
  const removed = await prisma.attentionItem
    .delete({ where: { id } })
    .catch((err: unknown) => {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return null;
      throw err;
    });

  if (!removed) return NextResponse.json({ error: "Attention item not found." }, { status: 404 });

  revalidate();
  return NextResponse.json({ success: true, id, message: "Attention item removed" });
}

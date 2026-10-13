import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

const announcementSchema = z.object({
  title: z.string().min(2).max(160),
  category: z.string().min(2).max(40),
  author: z.string().min(2).max(120),
  content: z.string().min(1).max(10000),
  location: z.string().max(200).optional(),
  isPinned: z.boolean().optional(),
  actionLabel: z.string().max(120).optional(),
  actionTab: z.string().max(80).optional(),
});

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== Role.ADMIN) return null;
  return session;
}

export async function GET() {
  const announcements = await prisma.announcement.findMany({
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ announcements });
}

export async function POST(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }
  const parsed = announcementSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const announcement = await prisma.announcement.create({ data: parsed.data });
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  return NextResponse.json({ announcement }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }
  const body = await request.json();
  const id = typeof body.id === "string" ? body.id : "";
  const parsed = announcementSchema.partial().safeParse(body);
  if (!id || !parsed.success) {
    return NextResponse.json({ error: parsed.success ? "Announcement id is required" : parsed.error.flatten() }, { status: 400 });
  }
  const announcement = await prisma.announcement.update({
    where: { id },
    data: parsed.data,
  });
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  return NextResponse.json({ announcement });
}

export async function DELETE(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Announcement id is required" }, { status: 400 });
  await prisma.announcement.delete({ where: { id } });
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  return NextResponse.json({ success: true });
}

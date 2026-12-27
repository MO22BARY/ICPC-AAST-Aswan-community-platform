import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma, sameText } from "@/lib/prisma";
import { mentionedNames } from "@/lib/mentions";
import { canManage } from "@/lib/roles";
import { Prisma, Role } from "@prisma/client";
import { COMMUNITY } from "@/config/community";

export const dynamic = "force-dynamic";

const announcementSchema = z.object({
  title: z.string().trim().min(2, "Title must contain at least 2 characters").max(160),
  category: z.string().trim().min(2, "Category must contain at least 2 characters").max(40),
  author: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().min(2, "Author must contain at least 2 characters").max(120).optional()
  ),
  content: z.string().trim().min(1, "Message is required").max(10000),
  location: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(200).optional()
  ),
  isPinned: z.boolean().optional(),
  actionLabel: z.string().max(120).optional(),
  actionTab: z.string().max(80).optional(),
});

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "announcements")) return null;
  return session;
}

export async function GET() {
  const announcements = await prisma.announcement.findMany({
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
  });

  // An author is free text typed by whoever posted the notice, not a stored link,
  // so the account behind it is matched here — by username first, then by the
  // display name the POST falls back to. A message mentions people by @username,
  // and those tokens are looked up in the same pass. The client only ever gets
  // what it needs to colour and link a name.
  const authorNames = [...new Set(announcements.map((a) => a.author.trim()).filter(Boolean))];
  const mentioned = [
    ...new Set(announcements.flatMap((a) => mentionedNames(a.content))),
  ];

  const accounts =
    authorNames.length || mentioned.length
      ? await prisma.user.findMany({
          where: {
            OR: [
              ...authorNames.flatMap((name) => [
                { username: sameText(name) },
                // Staff write the notices: a member who picks the same display name is not the author.
                { name: sameText(name), role: { not: Role.TRAINEE } },
              ]),
              ...(mentioned.length
                ? [{ username: { in: mentioned, mode: "insensitive" as const } }]
                : []),
            ],
          },
          select: {
            username: true,
            name: true,
            communityTitle: true,
            titleColor: true,
            cfRating: true,
          },
        })
      : [];

  // Mentions are keyed by username — that is the token itself. An author is free
  // text, so it also answers to the display name older notices were posted under.
  const people: Record<string, (typeof accounts)[number]> = {};
  const byAuthorText = new Map<string, (typeof accounts)[number]>();
  // Usernames last: they are unique, so nobody takes an author's place by picking the same display name.
  for (const account of accounts) byAuthorText.set(account.name.toLowerCase(), account);
  for (const account of accounts) {
    people[account.username.toLowerCase()] = account;
    byAuthorText.set(account.username.toLowerCase(), account);
  }

  return NextResponse.json({
    announcements: announcements.map((announcement) => ({
      ...announcement,
      authorProfile: byAuthorText.get(announcement.author.trim().toLowerCase()) ?? null,
    })),
    people,
  });
}

export async function POST(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }
  const parsed = announcementSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const announcement = await prisma.announcement.create({
    data: {
      ...parsed.data,
      author: parsed.data.author || session.user.name || `${COMMUNITY.shortName} Training Team`,
    },
  });
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  return NextResponse.json({ announcement }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid announcement payload" }, { status: 400 });
  }
  const id = typeof body.id === "string" ? body.id : "";
  const parsed = announcementSchema.partial().safeParse(body);
  if (!id || !parsed.success) {
    return NextResponse.json({ error: parsed.success ? "Announcement id is required" : parsed.error.flatten() }, { status: 400 });
  }
  const announcement = await prisma.announcement
    .update({ where: { id }, data: parsed.data })
    .catch((err: unknown) => {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return null;
      throw err;
    });
  if (!announcement) {
    return NextResponse.json({ error: "Announcement not found." }, { status: 404 });
  }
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
  const removed = await prisma.announcement
    .delete({ where: { id } })
    .catch((err: unknown) => {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return null;
      throw err;
    });
  if (!removed) {
    return NextResponse.json({ error: "Announcement not found." }, { status: 404 });
  }
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  return NextResponse.json({ success: true });
}

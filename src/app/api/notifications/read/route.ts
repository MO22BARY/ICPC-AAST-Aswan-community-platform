// src/app/api/notifications/read/route.ts
// Persists read notification keys per user in Postgres so dismissed items stay
// dismissed across logins, browsers, and devices.

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const markReadSchema = z.object({
  keys: z.array(z.string().trim().min(1).max(120)).min(1).max(100),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => null);
    const parsed = markReadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid notification keys." }, { status: 400 });
    }

    const uniqueKeys = Array.from(new Set(parsed.data.keys));
    await prisma.notificationRead.createMany({
      data: uniqueKeys.map((key) => ({
        userId: session.user.id,
        key,
      })),
      skipDuplicates: true,
    });

    return NextResponse.json({ ok: true, count: uniqueKeys.length });
  } catch (err) {
    console.error("[POST /api/notifications/read] error:", err);
    return NextResponse.json({ error: "Could not save read notifications." }, { status: 500 });
  }
}

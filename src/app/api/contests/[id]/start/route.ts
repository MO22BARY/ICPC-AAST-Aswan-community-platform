// src/app/api/contests/[id]/start/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageContests } from "@/lib/roles";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  context: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageContests(session.user.role)) {
    return NextResponse.json({ error: "Forbidden — staff only." }, { status: 403 });
  }

  const contest = await prisma.contest.findUnique({
    where: { id: context.params.id },
    select: { id: true, status: true, durationMinutes: true },
  });
  if (!contest) {
    return NextResponse.json({ error: "Contest not found." }, { status: 404 });
  }
  if (contest.status !== "UPCOMING") {
    return NextResponse.json(
      { error: "Only upcoming contests can be started." },
      { status: 409 }
    );
  }

  const now = new Date();
  const endsAt = new Date(now.getTime() + contest.durationMinutes * 60_000);

  const updated = await prisma.contest.updateMany({
    where: { id: contest.id, status: "UPCOMING" },
    data: {
      status: "LIVE",
      startedAt: now,
      endsAt,
    },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: "Contest was already started." }, { status: 409 });
  }

  return NextResponse.json({
    ok: true,
    status: "LIVE",
    startedAt: now.toISOString(),
    endsAt: endsAt.toISOString(),
  });
}

// src/app/api/contests/[id]/join/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  context: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const [me, contest] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, cfHandle: true, isVerified: true },
    }),
    prisma.contest.findUnique({
      where: { id: context.params.id },
      select: { id: true, status: true },
    }),
  ]);

  if (!contest) {
    return NextResponse.json({ error: "Contest not found." }, { status: 404 });
  }
  if (!me?.isVerified || !me.cfHandle) {
    return NextResponse.json(
      { error: "Verify your Codeforces handle in Settings before joining a contest." },
      { status: 403 }
    );
  }
  if (contest.status !== "UPCOMING" && contest.status !== "LIVE") {
    return NextResponse.json(
      { error: "Registration is closed for this contest." },
      { status: 409 }
    );
  }

  await prisma.contestParticipant.upsert({
    where: { contestId_userId: { contestId: contest.id, userId } },
    create: { contestId: contest.id, userId },
    update: {},
  });

  return NextResponse.json({ ok: true, joined: true });
}

// src/app/api/duels/[id]/cancel/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/roles";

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
  const duelId = context.params.id;

  const duel = await prisma.duel.findUnique({
    where: { id: duelId },
    select: { id: true, status: true, challengerId: true, opponentId: true },
  });

  if (!duel) {
    return NextResponse.json({ error: "Duel not found." }, { status: 404 });
  }
  if (duel.status !== "WAITING" && duel.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Only waiting or active duels can be cancelled." },
      { status: 409 }
    );
  }
  const isParticipant = duel.challengerId === userId || duel.opponentId === userId;
  if (!isParticipant && !isStaff(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const res = await prisma.duel.updateMany({
    where: { id: duelId, status: { in: ["WAITING", "ACTIVE"] } },
    data: {
      status: "CANCELLED",
      winnerId: null,
      completedAt: new Date(),
    },
  });

  if (res.count === 0) {
    return NextResponse.json(
      { error: "Duel has already ended." },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true, id: duelId, status: "CANCELLED" });
}

// src/app/api/duels/[id]/cancel/route.ts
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
  const duelId = context.params.id;

  const duel = await prisma.duel.findUnique({
    where: { id: duelId },
    select: { id: true, status: true, challengerId: true, opponentId: true },
  });

  if (!duel) {
    return NextResponse.json({ error: "Duel not found." }, { status: 404 });
  }
  if (duel.status !== "WAITING") {
    return NextResponse.json(
      { error: "Only waiting duels can be cancelled." },
      { status: 409 }
    );
  }
  if (duel.challengerId !== userId && duel.opponentId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.duel.update({
    where: { id: duelId },
    data: { status: "CANCELLED" },
  });

  return NextResponse.json({ ok: true });
}

// src/app/api/duels/[id]/sync/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { duelFailure } from "@/lib/duel-http";
import { syncDuel } from "@/lib/duel-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await syncDuel(params.id, session.user.id));
  } catch (err) {
    return duelFailure(err);
  }
}

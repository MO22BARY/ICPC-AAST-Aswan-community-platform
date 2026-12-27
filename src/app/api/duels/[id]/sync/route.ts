// src/app/api/duels/[id]/sync/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { duelFailure } from "@/lib/duel-http";
import { syncDuel } from "@/lib/duel-store";
import { refreshStandings } from "@/lib/standings-cache";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { justEnded, ...result } = await syncDuel(params.id, session.user.id);
    if (justEnded) refreshStandings();
    return NextResponse.json(result);
  } catch (err) {
    return duelFailure(err);
  }
}

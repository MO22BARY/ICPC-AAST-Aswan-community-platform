// src/app/api/duels/[id]/accept/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { duelFailure } from "@/lib/duel-http";
import { acceptDuel } from "@/lib/duel-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Freestyle: the problem the one who accepts sets for the challenger. */
const body = z.object({ pick: z.string().max(200).nullish() }).nullable();

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  try {
    return NextResponse.json({ duel: await acceptDuel(params.id, session.user.id, parsed.data?.pick ?? null) });
  } catch (err) {
    return duelFailure(err);
  }
}

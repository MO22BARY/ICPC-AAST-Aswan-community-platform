// src/app/api/team-duels/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { DUEL_TOPIC_TAGS } from "@/lib/duels";
import { createTeamDuel, listTeamDuels } from "@/lib/team-duel-store";
import { teamDuelFailure } from "@/lib/team-duel-http";

export const dynamic = "force-dynamic";

const rating = z.number().int().min(800).max(3000);
const settings = z
  .object({
    rules: z.enum(["ICPC", "LOCKOUT"]),
    teams: z.number().int().min(2).max(6),
    teamSize: z.number().int().min(2).max(6),
    problemCount: z.number().int().min(1).max(10),
    durationMinutes: z.number().int().min(5).max(300),
    ratingMin: rating,
    ratingMax: rating,
    tags: z.array(z.enum(DUEL_TOPIC_TAGS)).max(5),
  })
  .refine((s) => s.ratingMin <= s.ratingMax, "The rating range is upside down.");

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ duels: await listTeamDuels(session.user.id) });
  } catch (err) {
    return teamDuelFailure(err);
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = settings.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  try {
    return NextResponse.json({ id: await createTeamDuel(session.user.id, parsed.data) }, { status: 201 });
  } catch (err) {
    return teamDuelFailure(err);
  }
}

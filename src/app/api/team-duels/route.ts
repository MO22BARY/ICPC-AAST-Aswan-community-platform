// src/app/api/team-duels/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { duelFailure, tooManySetups } from "@/lib/duel-http";
import { duelSettingsFields, settleDuelSettings } from "@/lib/duel-settings";
import { createTeamDuel, listTeamDuels } from "@/lib/team-duel-store";

export const dynamic = "force-dynamic";

const body = z.object({
  ...duelSettingsFields,
  rules: z.enum(["ICPC", "LOCKOUT", "SPRINT"]),
  teams: z.number().int().min(2).max(6),
  teamSize: z.number().int().min(2).max(6),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ duels: await listTeamDuels(session.user.id) });
  } catch (err) {
    return duelFailure(err);
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const wait = tooManySetups(session.user.id, "create", 10);
  if (wait) return wait;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { rules, teams, teamSize, ...raw } = parsed.data;
  const settings = settleDuelSettings(rules, raw);
  if (typeof settings === "string") return NextResponse.json({ error: settings }, { status: 400 });
  try {
    return NextResponse.json({ id: await createTeamDuel(session.user.id, { ...settings, rules, teams, teamSize }) }, { status: 201 });
  } catch (err) {
    return duelFailure(err);
  }
}

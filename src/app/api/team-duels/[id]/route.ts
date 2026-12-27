// src/app/api/team-duels/[id]/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { duelFailure } from "@/lib/duel-http";
import { DuelError } from "@/lib/duel-problems";
import { isStaff } from "@/lib/roles";
import {
  cancelTeamDuel,
  hostOf,
  leaveTeamDuel,
  readTeamDuel,
  removeFromLobby,
  setTeamReady,
  startTeamDuel,
  syncTeamDuel,
  takeSeat,
} from "@/lib/team-duel-store";

export const dynamic = "force-dynamic";
/** Starting reads the history of up to 36 handles. */
export const maxDuration = 60;

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join"), team: z.number().int().min(0).max(5) }),
  z.object({ action: z.literal("ready"), ready: z.boolean() }),
  z.object({ action: z.literal("leave") }),
  z.object({ action: z.literal("sync") }),
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("remove"), playerId: z.string().min(1) }),
  z.object({ action: z.literal("cancel") }),
]);

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, props: Context) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await readTeamDuel(params.id, session.user.id));
  } catch (err) {
    return duelFailure(err);
  }
}

export async function POST(req: Request, props: Context) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;
  const parsed = actionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const body = parsed.data;

  try {
    if (body.action === "start" || body.action === "remove") {
      if ((await hostOf(params.id)) !== userId) throw new DuelError("Only the host can do that.", 403);
    }
    // Calling a running duel off takes everybody's result away, so it is a staff matter.
    if (body.action === "cancel" && !isStaff(session.user.role)) {
      throw new DuelError("Only the staff can call a duel off.", 403);
    }

    if (body.action === "join") await takeSeat(params.id, userId, body.team);
    else if (body.action === "ready") await setTeamReady(params.id, userId, body.ready);
    else if (body.action === "leave") await leaveTeamDuel(params.id, userId);
    else if (body.action === "sync") await syncTeamDuel(params.id);
    else if (body.action === "start") await startTeamDuel(params.id);
    else if (body.action === "remove") await removeFromLobby(params.id, body.playerId);
    else await cancelTeamDuel(params.id);
    return NextResponse.json(await readTeamDuel(params.id, userId));
  } catch (err) {
    return duelFailure(err);
  }
}

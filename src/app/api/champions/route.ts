// src/app/api/champions/route.ts
// GET reads the current edition. POST runs one action on it, then returns the new state.
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { canHostChampions } from "@/lib/roles";
import {
  advanceDraw,
  cancelEdition,
  ChampionsError,
  finishDraw,
  joinEdition,
  openEdition,
  publishCalendar,
  readChampions,
  removeEntry,
  saveSeeding,
  startDraw,
} from "@/lib/champions-store";

export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join") }),
  z.object({ action: z.literal("leave") }),
  z.object({
    action: z.literal("open"),
    title: z.string().trim().min(3).max(60),
    players: z.union([z.literal(12), z.literal(18), z.literal(24), z.literal(36)]),
  }),
  z.object({ action: z.literal("remove"), entryId: z.string().min(1) }),
  z.object({ action: z.literal("seed"), order: z.array(z.string().min(1)).max(36).nullable() }),
  z.object({ action: z.literal("startDraw") }),
  z.object({ action: z.literal("advanceDraw"), from: z.number().int().min(0).max(72) }),
  z.object({ action: z.literal("finishDraw") }),
  z.object({ action: z.literal("publishCalendar") }),
  z.object({ action: z.literal("cancel"), editionId: z.string().min(1) }),
]);

function failure(err: unknown) {
  if (err instanceof ChampionsError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("[/api/champions] error:", err);
  return NextResponse.json({ error: "The Champions League could not be loaded." }, { status: 500 });
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await readChampions(session.user.id));
  } catch (err) {
    return failure(err);
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;

  const parsed = actionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const body = parsed.data;
  const playerAction = body.action === "join" || body.action === "leave";
  if (!playerAction && !canHostChampions(session.user.role)) {
    return NextResponse.json({ error: "Only the organisers can do that." }, { status: 403 });
  }

  try {
    if (body.action === "join") await joinEdition(userId);
    else if (body.action === "leave") await removeEntry({ userId });
    else if (body.action === "open") await openEdition(userId, body.title, body.players);
    else if (body.action === "remove") await removeEntry({ id: body.entryId });
    else if (body.action === "seed") await saveSeeding(body.order);
    else if (body.action === "startDraw") await startDraw();
    else if (body.action === "advanceDraw") await advanceDraw(body.from);
    else if (body.action === "finishDraw") await finishDraw();
    else if (body.action === "publishCalendar") await publishCalendar();
    else await cancelEdition(body.editionId);
    return NextResponse.json(await readChampions(userId));
  } catch (err) {
    return failure(err);
  }
}

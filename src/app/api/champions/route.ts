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
  configureEdition,
  finishDraw,
  joinEdition,
  joinTeam,
  leaveEdition,
  openEdition,
  publishCalendar,
  readChampions,
  removeEntry,
  removeMember,
  saveSeeding,
  setMatchLevel,
  startDraw,
} from "@/lib/champions-store";
import {
  awardMatch,
  replayMatch,
  setReady,
  startKnockouts,
  syncLiveMatch,
} from "@/lib/champions-match-store";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/lib/champions-league";
import { DUEL_TOPIC_TAGS } from "@/lib/duels";

export const dynamic = "force-dynamic";
// Starting a match reads the Codeforces history of everybody on both sides first, and
// Codeforces takes one request at a time.
export const maxDuration = 300;

const id = z.string().min(1);
const rating = z.number().int().min(800).max(3000).multipleOf(100);
/** Which combinations make a league is decided by validSettings, not here. */
const settings = z.object({
  title: z.string().trim().min(3).max(60),
  players: z.number().int().min(MIN_PLAYERS).max(MAX_PLAYERS),
  teamSize: z.number().int().min(1).max(6),
  matchesEach: z.number().int(),
  bracket: z.number().int(),
  playoffs: z.boolean(),
  matchProblems: z.number().int().min(1).max(5),
  matchMinutes: z.number().int().min(15).max(180),
  roundDays: z.number().int().min(1).max(30),
  ratingMin: rating,
  ratingMax: rating,
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join"), team: z.string().trim().min(2).max(30).optional() }),
  z.object({ action: z.literal("joinTeam"), entryId: id }),
  z.object({ action: z.literal("removeMember"), userId: id }),
  z.object({ action: z.literal("leave") }),
  z.object({ action: z.literal("open"), settings }),
  z.object({ action: z.literal("configure"), settings }),
  z.object({ action: z.literal("remove"), entryId: z.string().min(1) }),
  z.object({ action: z.literal("seed"), order: z.array(z.string().min(1)).max(MAX_PLAYERS).nullable() }),
  z.object({ action: z.literal("startDraw") }),
  z.object({ action: z.literal("advanceDraw"), from: z.number().int().min(0).max(MAX_PLAYERS * 2) }),
  z.object({ action: z.literal("finishDraw") }),
  z.object({ action: z.literal("publishCalendar") }),
  z.object({ action: z.literal("setLevel"), ratingMin: rating, ratingMax: rating }),
  z.object({
    action: z.literal("ready"),
    matchId: id,
    ready: z.boolean(),
    topic: z.enum(DUEL_TOPIC_TAGS).optional(),
  }),
  z.object({ action: z.literal("sync") }),
  z.object({ action: z.literal("award"), matchId: id, winnerId: id.nullable() }),
  z.object({ action: z.literal("replay"), matchId: id }),
  z.object({ action: z.literal("startKnockouts") }),
  z.object({ action: z.literal("cancel"), editionId: z.string().min(1) }),
]);

/** Everything else belongs to the host. */
const OPEN_TO_ALL = new Set<string>(["join", "joinTeam", "removeMember", "leave", "ready", "sync"]);

function failure(err: unknown) {
  if (err instanceof ChampionsError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("[/api/champions] error:", err);
  return NextResponse.json({ error: "The cup could not be loaded." }, { status: 500 });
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
  if (!OPEN_TO_ALL.has(body.action) && !canHostChampions(session.user.role)) {
    return NextResponse.json({ error: "Only the host can do that." }, { status: 403 });
  }

  try {
    if (body.action === "join") await joinEdition(userId, body.team);
    else if (body.action === "joinTeam") await joinTeam(userId, body.entryId);
    else if (body.action === "removeMember") {
      await removeMember(userId, canHostChampions(session.user.role), body.userId);
    } else if (body.action === "leave") await leaveEdition(userId);
    else if (body.action === "open") await openEdition(userId, body.settings);
    else if (body.action === "configure") await configureEdition(body.settings);
    else if (body.action === "remove") await removeEntry(body.entryId);
    else if (body.action === "seed") await saveSeeding(body.order);
    else if (body.action === "startDraw") await startDraw();
    else if (body.action === "advanceDraw") await advanceDraw(body.from);
    else if (body.action === "finishDraw") await finishDraw();
    else if (body.action === "publishCalendar") await publishCalendar();
    else if (body.action === "setLevel") {
      if (body.ratingMin > body.ratingMax) throw new ChampionsError("The lowest rating is above the highest.", 400);
      await setMatchLevel(body.ratingMin, body.ratingMax);
    } else if (body.action === "ready") await setReady(userId, body.matchId, body.ready, body.topic);
    else if (body.action === "sync") await syncLiveMatch();
    else if (body.action === "award") await awardMatch(body.matchId, body.winnerId);
    else if (body.action === "replay") await replayMatch(body.matchId);
    else if (body.action === "startKnockouts") await startKnockouts();
    else await cancelEdition(body.editionId);
    return NextResponse.json(await readChampions(userId));
  } catch (err) {
    return failure(err);
  }
}

// src/app/api/duels/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { duelFailure, tooManySetups } from "@/lib/duel-http";
import { DUEL_RULES } from "@/lib/duel-rules";
import { duelSettingsFields, settleDuelSettings } from "@/lib/duel-settings";
import { lastFinishedDuel } from "@/lib/duel-standings";
import { createDuel, DUEL_INCLUDE, lobbyOpenSince, presentDuel } from "@/lib/duel-store";

export const dynamic = "force-dynamic";

/** How long a finished duel still greets its players with the result. */
const RESULT_SHOWN_MS = 24 * 60 * 60 * 1000;

const createDuelSchema = z.object({
  ...duelSettingsFields,
  mode: z.enum(["ICPC", "LOCKOUT", "SPRINT", "FREESTYLE"]).default("ICPC"),
  ratingMin: duelSettingsFields.ratingMin.default(800),
  ratingMax: duelSettingsFields.ratingMax.default(1000),
  problemCount: duelSettingsFields.problemCount.optional(),
  durationMinutes: duelSettingsFields.durationMinutes.optional(),
  opponentId: z.string().min(1).nullish(),
  /** Freestyle: the problem the challenger sets for the rival. */
  pick: z.string().max(200).nullish(),
});

/**
 * GET /api/duels -> what is happening now. Open pages ask every few seconds, so whatever
 * only changes when a duel ends lives in /api/duels/standings.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  try {
    const [me, openDuels, lastDuel, lastFinished] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { cfHandle: true, isVerified: true, duelRating: true, duelMaxRating: true },
      }),
      prisma.duel.findMany({
        where: { OR: [{ status: "ACTIVE" }, { status: "WAITING", createdAt: { gte: lobbyOpenSince() } }] },
        orderBy: { createdAt: "desc" },
        include: DUEL_INCLUDE,
      }),
      prisma.duel.findFirst({
        where: {
          status: "COMPLETED",
          completedAt: { gte: new Date(Date.now() - RESULT_SHOWN_MS) },
          // A rival who deleted the account took the winner's name along.
          opponentId: { not: null },
          OR: [{ challengerId: userId }, { opponentId: userId }],
        },
        orderBy: { completedAt: "desc" },
        include: DUEL_INCLUDE,
      }),
      lastFinishedDuel(),
    ]);
    // What the ledger paid, which the daily limits can make nothing.
    const lastDuelXp =
      lastDuel &&
      (await prisma.xpTransaction.findFirst({
        where: { userId, createdAt: { gte: lastDuel.createdAt }, reason: { contains: `[duel:${lastDuel.id}]` } },
        select: { amount: true },
      }));

    // A challenge someone else sent is theirs until it is accepted.
    const myDuel =
      openDuels.find((d) => d.status === "ACTIVE" && (d.challengerId === userId || d.opponentId === userId)) ??
      openDuels.find((d) => d.status === "WAITING" && d.challengerId === userId) ??
      null;
    const waiting = openDuels.filter((d) => d.status === "WAITING");

    const forgotten = new Date(Date.now() - 60 * 60_000);
    const show = (duel: (typeof openDuels)[number]) => presentDuel(duel, userId);
    return NextResponse.json({
      currentUser: {
        id: userId,
        cfHandle: me?.cfHandle ?? null,
        isVerified: Boolean(me?.isVerified && me?.cfHandle),
        duelRating: me?.duelRating ?? null,
        duelMaxRating: me?.duelMaxRating ?? null,
      },
      now: new Date(),
      myDuel: myDuel && show(myDuel),
      myResult: lastDuel ? { duel: show(lastDuel), xp: lastDuelXp?.amount ?? null } : null,
      incomingChallenges: waiting.filter((d) => d.opponentId === userId).map(show),
      openLobby: waiting.filter((d) => d.opponentId === null && d.challengerId !== userId).map(show),
      // One that both players left is over; the night run writes its result.
      liveArena: openDuels.filter((d) => d.status === "ACTIVE" && d.endsAt && d.endsAt > forgotten).map(show),
      // Changes when any duel ends, which is when the page reads the standings again.
      lastFinished,
    });
  } catch (err) {
    console.error("[GET /api/duels] error:", err);
    return NextResponse.json(
      { error: "Duels table is not available yet or database unreachable." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const wait = tooManySetups(session.user.id, "create", 10);
  if (wait) return wait;
  const parsed = createDuelSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { mode, opponentId, pick, ...raw } = parsed.data;
  const settings = settleDuelSettings(mode, {
    ...raw,
    problemCount: raw.problemCount ?? DUEL_RULES[mode].problemCount,
    durationMinutes: raw.durationMinutes ?? DUEL_RULES[mode].durationMinutes,
  });
  if (typeof settings === "string") return NextResponse.json({ error: settings }, { status: 400 });
  if (mode === "FREESTYLE" && settings.customProblems.length) {
    return NextResponse.json({ error: "Freestyle already has a problem from each player." }, { status: 400 });
  }
  try {
    const duel = await createDuel(session.user.id, opponentId ?? null, mode, settings, pick ?? null);
    return NextResponse.json({ duel }, { status: 201 });
  } catch (err) {
    return duelFailure(err);
  }
}

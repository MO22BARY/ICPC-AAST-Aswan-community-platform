// src/app/api/duels/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { duelFailure } from "@/lib/duel-http";
import { DUEL_RULES } from "@/lib/duel-rules";
import { duelSettingsFields, settleDuelSettings } from "@/lib/duel-settings";
import { createDuel, DUEL_INCLUDE, presentDuel } from "@/lib/duel-store";

export const dynamic = "force-dynamic";

const RECENT_DUELS = 20;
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

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  try {
    const [me, openDuels, recentDuels, lastDuel, verifiedOpponents] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          username: true,
          name: true,
          cfHandle: true,
          isVerified: true,
          duelRating: true,
          duelMaxRating: true,
        },
      }),
      // Read apart from the finished ones: a busy week must not push a duel that is
      // still open off the page while it keeps its players from starting another.
      prisma.duel.findMany({
        where: { status: { in: ["WAITING", "ACTIVE"] } },
        orderBy: { createdAt: "desc" },
        include: DUEL_INCLUDE,
      }),
      prisma.duel.findMany({
        where: { status: "COMPLETED" },
        orderBy: { createdAt: "desc" },
        take: RECENT_DUELS,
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
      prisma.user.findMany({
        where: {
          isVerified: true,
          cfHandle: { not: null },
        },
        select: {
          id: true,
          username: true,
          name: true,
          cfHandle: true,
          cfRating: true,
          cfRank: true,
          duelRating: true,
          duelMaxRating: true,
          titleColor: true,
          squad: { select: { name: true } },
        },
        orderBy: [{ cfRating: "desc" }, { totalXp: "desc" }],
        take: 500,
      }),
    ]);

    // A challenge someone else sent is theirs until it is accepted.
    const myDuel =
      openDuels.find(
        (d) => d.status === "ACTIVE" && (d.challengerId === userId || d.opponentId === userId)
      ) ??
      openDuels.find((d) => d.status === "WAITING" && d.challengerId === userId) ??
      null;

    const incomingChallenges = openDuels.filter(
      (d) => d.status === "WAITING" && d.opponentId === userId
    );

    const openLobby = openDuels.filter(
      (d) => d.status === "WAITING" && d.opponentId === null && d.challengerId !== userId
    );

    const liveArena = openDuels.filter((d) => d.status === "ACTIVE");

    // W/L/D records across all completed duels (for both current user and Verified Players directory)
    const [allCompleted, lastDuelXp] = await Promise.all([
      prisma.duel.findMany({
        where: { status: "COMPLETED" },
        select: { challengerId: true, opponentId: true, winnerId: true },
      }),
      // What the ledger paid, which the daily limits can make nothing.
      lastDuel
        ? prisma.xpTransaction.findFirst({
            where: { userId, reason: { contains: `[duel:${lastDuel.id}]` } },
            select: { amount: true },
          })
        : null,
    ]);

    const recordMap = new Map<string, { wins: number; losses: number; draws: number }>();
    const bump = (uid: string, field: "wins" | "losses" | "draws") => {
      const cur = recordMap.get(uid) ?? { wins: 0, losses: 0, draws: 0 };
      cur[field]++;
      recordMap.set(uid, cur);
    };
    for (const d of allCompleted) {
      const players = [d.challengerId, d.opponentId].filter((x): x is string => Boolean(x));
      for (const pid of players) {
        if (!d.winnerId) bump(pid, "draws");
        else if (d.winnerId === pid) bump(pid, "wins");
        else bump(pid, "losses");
      }
    }

    const myRecord = recordMap.get(userId) ?? { wins: 0, losses: 0, draws: 0 };
    const verifiedPlayers = verifiedOpponents.map((u) => {
      const rec = recordMap.get(u.id) ?? { wins: 0, losses: 0, draws: 0 };
      return {
        id: u.id,
        username: u.username,
        name: u.name,
        cfHandle: u.cfHandle!,
        cfRating: u.cfRating,
        cfRank: u.cfRank,
        duelRating: u.duelRating,
        duelMaxRating: u.duelMaxRating,
        titleColor: u.titleColor,
        group: u.squad?.name ?? null,
        wins: rec.wins,
        losses: rec.losses,
        draws: rec.draws,
      };
    });

    const rankings = verifiedPlayers
      .filter((u) => typeof u.duelRating === "number")
      .sort((a, b) => {
        const diff = (b.duelRating ?? 0) - (a.duelRating ?? 0);
        if (diff !== 0) return diff;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return a.losses - b.losses;
      });

    const show = (duel: (typeof openDuels)[number]) => presentDuel(duel, userId);
    return NextResponse.json({
      currentUser: {
        id: me?.id ?? userId,
        cfHandle: me?.cfHandle ?? null,
        isVerified: Boolean(me?.isVerified && me?.cfHandle),
        duelRating: me?.duelRating ?? null,
        duelMaxRating: me?.duelMaxRating ?? null,
      },
      now: new Date(),
      myDuel: myDuel && show(myDuel),
      myResult: lastDuel ? { duel: show(lastDuel), xp: lastDuelXp?.amount ?? null } : null,
      incomingChallenges: incomingChallenges.map(show),
      openLobby: openLobby.map(show),
      liveArena: liveArena.map(show),
      recentDuels: recentDuels.map(show),
      record: myRecord,
      opponents: verifiedPlayers.filter((u) => u.id !== userId),
      verifiedPlayers,
      rankings,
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

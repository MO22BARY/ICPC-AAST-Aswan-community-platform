// src/app/api/duels/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DUEL_MODE_CONFIG, type DuelModeKey } from "@/lib/duels";
import { holdPlayers } from "@/lib/duel-store";

export const dynamic = "force-dynamic";

const RECENT_DUELS = 20;
/** How long a finished duel still greets its players with the result. */
const RESULT_SHOWN_MS = 24 * 60 * 60 * 1000;

const DUEL_USER_SELECT = {
  id: true,
  username: true,
  name: true,
  cfHandle: true,
  cfRating: true,
  duelRating: true,
  titleColor: true,
  image: true,
  cfAvatar: true,
} as const;

const createDuelSchema = z.object({
  mode: z.enum(["SPRINT", "LOCKOUT"]).default("SPRINT"),
  problemCount: z.number().int().min(1).max(6).optional(),
  durationMinutes: z.number().int().min(5).max(180).optional(),
  ratingMin: z.number().int().min(800).max(3000).default(800),
  ratingMax: z.number().int().min(800).max(3000).default(1000),
  tags: z.array(z.string().trim().min(1).max(40)).max(5).optional().default([]),
  opponentId: z.string().min(1).optional().nullable(),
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
        include: {
          challenger: { select: DUEL_USER_SELECT },
          opponent: { select: DUEL_USER_SELECT },
          winner: { select: DUEL_USER_SELECT },
          problems: { orderBy: { order: "asc" } },
        },
      }),
      prisma.duel.findMany({
        where: { status: "COMPLETED" },
        orderBy: { createdAt: "desc" },
        take: RECENT_DUELS,
        include: {
          challenger: { select: DUEL_USER_SELECT },
          opponent: { select: DUEL_USER_SELECT },
          winner: { select: DUEL_USER_SELECT },
          problems: { orderBy: { order: "asc" } },
        },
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
        include: {
          challenger: { select: DUEL_USER_SELECT },
          opponent: { select: DUEL_USER_SELECT },
          winner: { select: DUEL_USER_SELECT },
          problems: { orderBy: { order: "asc" } },
        },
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

    return NextResponse.json({
      currentUser: {
        id: me?.id ?? userId,
        cfHandle: me?.cfHandle ?? null,
        isVerified: Boolean(me?.isVerified && me?.cfHandle),
        duelRating: me?.duelRating ?? null,
        duelMaxRating: me?.duelMaxRating ?? null,
      },
      myDuel,
      myResult: lastDuel ? { duel: lastDuel, xp: lastDuelXp?.amount ?? null } : null,
      incomingChallenges,
      openLobby,
      liveArena,
      recentDuels,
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
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  try {
    const body = await req.json().catch(() => null);
    const parsed = createDuelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid duel settings.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mode, problemCount, durationMinutes, ratingMin, ratingMax, tags, opponentId } = parsed.data;
    if (ratingMax < ratingMin) {
      return NextResponse.json(
        { error: "Max rating must be greater than or equal to min rating." },
        { status: 400 }
      );
    }

    const me = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, cfHandle: true, isVerified: true },
    });
    if (!me?.isVerified || !me.cfHandle) {
      return NextResponse.json(
        { error: "Verify your Codeforces handle in Settings before creating a duel." },
        { status: 403 }
      );
    }

    if (opponentId && opponentId === userId) {
      return NextResponse.json(
        { error: "You cannot challenge yourself." },
        { status: 400 }
      );
    }

    if (opponentId) {
      const opp = await prisma.user.findUnique({
        where: { id: opponentId },
        select: { id: true, isVerified: true, cfHandle: true },
      });
      if (!opp?.isVerified || !opp.cfHandle) {
        return NextResponse.json(
          { error: "That opponent does not have a verified Codeforces handle." },
          { status: 400 }
        );
      }
    }

    const cfg = DUEL_MODE_CONFIG[mode as DuelModeKey];
    const finalProblemCount = problemCount ?? cfg.problemCount;
    const finalDuration = durationMinutes ?? cfg.durationMinutes;
    const cleanTags = Array.from(new Set(tags.map((t) => t.toLowerCase())));

    const duel = await prisma.$transaction(async (tx) => {
      await holdPlayers(tx, [userId]);
      const existing = await tx.duel.findFirst({
        where: {
          OR: [
            { status: "WAITING", challengerId: userId },
            { status: "ACTIVE", OR: [{ challengerId: userId }, { opponentId: userId }] },
          ],
        },
        select: { id: true },
      });
      if (existing) return null;

      return tx.duel.create({
        data: {
          mode,
          status: "WAITING",
          ratingMin,
          ratingMax,
          problemCount: finalProblemCount,
          durationMinutes: finalDuration,
          tags: cleanTags,
          challengerId: userId,
          opponentId: opponentId || null,
        },
        include: {
          challenger: { select: DUEL_USER_SELECT },
          opponent: { select: DUEL_USER_SELECT },
          problems: true,
        },
      });
    });
    if (!duel) {
      return NextResponse.json(
        { error: "Finish or cancel your current duel before starting a new one." },
        { status: 409 }
      );
    }

    return NextResponse.json({ duel }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/duels] error:", err);
    return NextResponse.json({ error: "Could not create duel." }, { status: 500 });
  }
}

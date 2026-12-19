// src/app/api/contests/[id]/sync/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { syncAndMaybeFinalizeContest } from "@/lib/contest-sync";

export const dynamic = "force-dynamic";

const CONTEST_SYNC_COOLDOWN_MS = 12_000;

export async function POST(
  _req: Request,
  context: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contest = await prisma.contest.findUnique({
    where: { id: context.params.id },
    select: { id: true, status: true, lastSyncedAt: true, endsAt: true },
  });
  if (!contest) {
    return NextResponse.json({ error: "Contest not found." }, { status: 404 });
  }
  if (contest.status !== "LIVE") {
    return NextResponse.json({ synced: false, ended: contest.status === "ENDED" });
  }

  const now = Date.now();
  const expired = Boolean(contest.endsAt && now >= contest.endsAt.getTime());
  if (
    !expired &&
    contest.lastSyncedAt &&
    now - contest.lastSyncedAt.getTime() < CONTEST_SYNC_COOLDOWN_MS
  ) {
    const waitSec = Math.ceil(
      (CONTEST_SYNC_COOLDOWN_MS - (now - contest.lastSyncedAt.getTime())) / 1000
    );
    return NextResponse.json(
      { error: `Wait ${waitSec}s before syncing Codeforces again.`, retryAfterSec: waitSec },
      { status: 429 }
    );
  }

  const result = await syncAndMaybeFinalizeContest(contest.id);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}

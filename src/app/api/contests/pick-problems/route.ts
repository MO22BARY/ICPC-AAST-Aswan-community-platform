// src/app/api/contests/pick-problems/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { canManageContests } from "@/lib/roles";
import { fetchCfProblemset, cfProblemKey, cfProblemUrl } from "@/lib/duels";
import { CONTEST_DEFAULT_BASE_POINTS } from "@/lib/contests";

export const dynamic = "force-dynamic";

const pickSchema = z.object({
  count: z.number().int().min(1).max(8).default(4),
  ratingMin: z.number().int().min(800).max(3000).default(800),
  ratingMax: z.number().int().min(800).max(3000).default(1600),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageContests(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const raw = await req.json().catch(() => ({}));
  const parsed = pickSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid auto-pick parameters." }, { status: 400 });
  }

  const { count, ratingMin } = parsed.data;
  const ratingMax = Math.max(ratingMin, parsed.data.ratingMax);

  try {
    const pool = await fetchCfProblemset();
    const candidates = pool.filter((p) => {
      if (typeof p.rating !== "number") return false;
      if (p.rating < ratingMin || p.rating > ratingMax) return false;
      if (p.tags?.includes("*special")) return false;
      return true;
    });

    if (candidates.length < count) {
      return NextResponse.json(
        { error: `Only ${candidates.length} problems found in ★ ${ratingMin}–${ratingMax}.` },
        { status: 404 }
      );
    }

    // Shuffle and pick `count` distinct problems, then sort ascending by rating
    const copy = [...candidates];
    const picked = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * copy.length);
      picked.push(copy.splice(idx, 1)[0]);
    }
    picked.sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0));

    return NextResponse.json({
      problems: picked.map((p, i) => ({
        input: cfProblemKey(p.contestId, p.index),
        name: p.name,
        rating: p.rating ?? null,
        problemUrl: cfProblemUrl(p.contestId, p.index),
        basePoints:
          CONTEST_DEFAULT_BASE_POINTS[Math.min(i, CONTEST_DEFAULT_BASE_POINTS.length - 1)],
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not load Codeforces problemset." },
      { status: 502 }
    );
  }
}

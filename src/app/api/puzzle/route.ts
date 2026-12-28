// src/app/api/puzzle/route.ts
// Daily Challenge check-in.
//
// The client only tells us WHICH puzzle was attempted and WHICH option was
// picked. The correct answer and the XP amount are resolved server-side from
// the canonical puzzle catalog — never from the request body — and the award
// is idempotent per (user, puzzle, day). Staff write puzzles for today and for
// the days after it; nobody else hears of those before their day.
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { answerDailyPuzzle, dailyPuzzleXp } from "@/lib/xp-engine";
import { prisma } from "@/lib/prisma";
import { PuzzleCategory } from "@prisma/client";
import { canManage } from "@/lib/roles";
import { MAX_DAYS_AHEAD, scheduleDays } from "@/lib/puzzle-schedule";
import { cairoDateString } from "@/lib/server-time";
import { z } from "zod";

export const dynamic = "force-dynamic";

const puzzlePayloadSchema = z.object({
  date: z.string().optional(),
  title: z.string().trim().min(2, "Title must contain at least 2 characters").max(160),
  category: z.nativeEnum(PuzzleCategory),
  question: z.string().trim().min(2, "Question must contain at least 2 characters").max(10000),
  codeSnippet: z.string().trim().max(20000).optional(),
  options: z
    .array(z.string().trim().min(1, "Options cannot be empty").max(500))
    .min(2, "Add at least two answer options")
    .max(6, "Use no more than six answer options")
    .refine((options) => new Set(options).size === options.length, "Every answer option must be different"),
  correctAnswer: z.string().trim().min(1, "Select a correct answer"),
  explanation: z.string().trim().min(1, "Explanation is required").max(10000),
  xpReward: z.coerce.number().int().min(10).max(20),
});

function todayKey() {
  return cairoDateString();
}

function serializePuzzle(
  puzzle: {
    id: string;
    date: string;
    title: string;
    category: PuzzleCategory;
    question: string;
    codeSnippet: string | null;
    options: string[];
    correctAnswer: string;
    explanation: string;
    xpReward: number;
  },
  opts: { revealAnswer: boolean; solvedByMe?: boolean; missedByMe?: boolean }
) {
  const { correctAnswer, explanation, ...publicFields } = puzzle;
  return {
    ...publicFields,
    codeSnippet: puzzle.codeSnippet || undefined,
    solvedByMe: opts.solvedByMe ?? false,
    missedByMe: opts.missedByMe ?? false,
    xpNow: dailyPuzzleXp(puzzle.xpReward, opts.missedByMe ?? false),
    ...(opts.revealAnswer ? { correctAnswer, explanation } : {}),
  };
}

export async function GET() {
  const puzzle = await prisma.dailyPuzzle.findUnique({ where: { date: todayKey() } });
  if (!puzzle) return NextResponse.json({ puzzle: null });

  const session = await getServerSession(authOptions);
  const mayEdit = canManage(session?.user.role, "puzzle");
  let solvedByMe = false;
  let missedByMe = false;
  if (session?.user?.id) {
    const mine = {
      where: { puzzleId_userId: { puzzleId: puzzle.id, userId: session.user.id } },
      select: { id: true },
    };
    const [solve, miss] = await Promise.all([
      prisma.puzzleSolve.findUnique(mine),
      prisma.puzzleMiss.findUnique(mine),
    ]);
    solvedByMe = solve !== null;
    missedByMe = miss !== null;
  }

  // Answers only ship to admins (editing) or users who already solved it —
  // never to the general client, which could farm XP by posting the answer.
  return NextResponse.json({
    puzzle: serializePuzzle(puzzle, { revealAnswer: mayEdit || solvedByMe, solvedByMe, missedByMe }),
  });
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || !canManage(session.user.role, "puzzle")) {
    return NextResponse.json({ error: "Forbidden — Admin and Training only" }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = puzzlePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid puzzle payload" },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  if (!payload.options.includes(payload.correctAnswer)) {
    return NextResponse.json(
      { error: "Correct answer must match one of the options" },
      { status: 400 }
    );
  }
  const date = payload.date ?? todayKey();
  if (!scheduleDays(MAX_DAYS_AHEAD).includes(date)) {
    return NextResponse.json(
      { error: "Choose today or one of the days ahead. A puzzle whose day is over stays as it was." },
      { status: 400 }
    );
  }
  const fields = {
    title: payload.title,
    category: payload.category,
    question: payload.question,
    codeSnippet: payload.codeSnippet || null,
    options: payload.options,
    correctAnswer: payload.correctAnswer,
    explanation: payload.explanation,
    xpReward: payload.xpReward,
  };
  const puzzle = await prisma.$transaction(async (tx) => {
    const before = await tx.dailyPuzzle.findUnique({ where: { date }, select: { id: true, correctAnswer: true } });
    // Whoever was marked wrong by an answer key that has been corrected loses nothing for it.
    if (before && before.correctAnswer !== payload.correctAnswer) {
      await tx.puzzleMiss.deleteMany({ where: { puzzleId: before.id } });
    }
    return tx.dailyPuzzle.upsert({ where: { date }, update: fields, create: { date, ...fields } });
  });
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  return NextResponse.json({ puzzle: serializePuzzle(puzzle, { revealAnswer: true }) });
}

// DELETE /api/puzzle?date=YYYY-MM-DD -> drops a puzzle written for a day that has not begun.
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || !canManage(session.user.role, "puzzle")) {
    return NextResponse.json({ error: "Forbidden — Admin and Training only" }, { status: 403 });
  }
  const date = req.nextUrl.searchParams.get("date") ?? "";
  if (date <= todayKey()) {
    return NextResponse.json({ error: "Trainees already have this puzzle. Edit it instead." }, { status: 400 });
  }
  await prisma.dailyPuzzle.deleteMany({ where: { date } });
  return NextResponse.json({ ok: true });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Sign in to answer the puzzle." }, { status: 401 });
    }
    if (canManage(session.user.role, "puzzle")) {
      return NextResponse.json(
        { error: "Whoever runs the puzzle can read its answer, so it pays them no XP." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const { puzzleId, selectedOption } = (body ?? {}) as {
      puzzleId?: unknown;
      selectedOption?: unknown;
    };

    if (!puzzleId || typeof puzzleId !== "string" || !selectedOption) {
      return NextResponse.json(
        { error: "Missing required fields: puzzleId, selectedOption" },
        { status: 400 }
      );
    }

    // Resolve the puzzle and authoritative answer from PostgreSQL.
    const puzzle = await prisma.dailyPuzzle.findFirst({
      where: { id: puzzleId, date: todayKey() },
    });
    if (!puzzle) {
      return NextResponse.json({ error: "That puzzle is over. Answer today's one." }, { status: 404 });
    }

    const answer = await answerDailyPuzzle(session.user.id, puzzle, String(selectedOption));
    if (answer.outcome === "wrong") {
      return NextResponse.json({
        success: false,
        isCorrect: false,
        xpNow: answer.xpNow,
        message: `Not this one. Read it again: the right answer now pays +${answer.xpNow} XP.`,
      });
    }

    revalidatePath("/", "layout");
    revalidatePath("/trainee");
    refreshStandings();
    return NextResponse.json({
      success: true,
      isCorrect: true,
      message:
        answer.outcome === "solved"
          ? `Correct answer! +${answer.xpAwarded} XP awarded to your profile.`
          : `Correct answer! You already earned the XP for "${puzzle.title}" today.`,
      // The solve row now exists, so revealing the answer here is safe.
      correctAnswer: puzzle.correctAnswer,
      explanation: puzzle.explanation,
    });
  } catch (error) {
    console.error("Daily Puzzle API Error:", error);
    return NextResponse.json(
      { error: "Your answer could not be saved. Please try again." },
      { status: 500 }
    );
  }
}

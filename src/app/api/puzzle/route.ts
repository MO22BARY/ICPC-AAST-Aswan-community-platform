// src/app/api/puzzle/route.ts
// Daily Challenge check-in.
//
// The client only tells us WHICH puzzle was attempted and WHICH option was
// picked. The correct answer and the XP amount are resolved server-side from
// the canonical puzzle catalog — never from the request body — and the award
// is idempotent per (user, puzzle, day).
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { processDailyPuzzleSolve, XP_CONFIG } from "@/lib/xp-engine";
import { prisma } from "@/lib/prisma";
import { PuzzleCategory } from "@prisma/client";
import { canManage } from "@/lib/roles";
import { cairoDateString } from "@/lib/server-time";
import { z } from "zod";

export const dynamic = "force-dynamic";

const puzzlePayloadSchema = z.object({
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
  opts: { revealAnswer: boolean; solvedByMe?: boolean }
) {
  const { correctAnswer, explanation, ...publicFields } = puzzle;
  return {
    ...publicFields,
    codeSnippet: puzzle.codeSnippet || undefined,
    solvedByMe: opts.solvedByMe ?? false,
    ...(opts.revealAnswer ? { correctAnswer, explanation } : {}),
  };
}

export async function GET() {
  const puzzle = await prisma.dailyPuzzle.findUnique({ where: { date: todayKey() } });
  if (!puzzle) return NextResponse.json({ puzzle: null });

  const session = await getServerSession(authOptions);
  const mayEdit = canManage(session?.user.role, "puzzle");
  let solvedByMe = false;
  if (session?.user?.id) {
    const solve = await prisma.puzzleSolve.findUnique({
      where: { puzzleId_userId: { puzzleId: puzzle.id, userId: session.user.id } },
      select: { id: true },
    });
    solvedByMe = Boolean(solve);
  }

  // Answers only ship to admins (editing) or users who already solved it —
  // never to the general client, which could farm XP by posting the answer.
  return NextResponse.json({
    puzzle: serializePuzzle(puzzle, { revealAnswer: mayEdit || solvedByMe, solvedByMe }),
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
  const date = todayKey();
  const puzzle = await prisma.dailyPuzzle.upsert({
    where: { date },
    update: {
      title: payload.title,
      category: payload.category,
      question: payload.question,
      codeSnippet: payload.codeSnippet || null,
      options: payload.options,
      correctAnswer: payload.correctAnswer,
      explanation: payload.explanation,
      xpReward: payload.xpReward,
    },
    create: {
      date,
      title: payload.title,
      category: payload.category,
      question: payload.question,
      codeSnippet: payload.codeSnippet || null,
      options: payload.options,
      correctAnswer: payload.correctAnswer,
      explanation: payload.explanation,
      xpReward: payload.xpReward,
    },
  });
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  return NextResponse.json({ puzzle: serializePuzzle(puzzle, { revealAnswer: true }) });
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

    const isCorrect =
      typeof selectedOption === "string" &&
      selectedOption.trim() === puzzle.correctAnswer.trim();

    if (!isCorrect) {
      return NextResponse.json({
        success: false,
        isCorrect: false,
        message: "Incorrect answer. Analyze the code trace or algorithm complexity and try again!",
      });
    }

    // Server clock decides the "day" so clients can't farm by faking dates.
    const today = puzzle.date;

    // Clamp to the configured daily-puzzle XP band — never trust a client amount.
    const xpReward = Math.min(
      Math.max(Number(puzzle.xpReward) || XP_CONFIG.DAILY_PUZZLE_MIN, XP_CONFIG.DAILY_PUZZLE_MIN),
      XP_CONFIG.DAILY_PUZZLE_MAX
    );

    // Record the solve row so GET /api/puzzle returns solvedByMe: true across reloads.
    await prisma.puzzleSolve.createMany({
      data: { puzzleId: puzzle.id, userId: session.user.id },
      skipDuplicates: true,
    });

    const result = await processDailyPuzzleSolve({
      userId: session.user.id,
      puzzleTitle: puzzle.title,
      date: today,
      xpReward,
      idempotencyKey: `${puzzle.id} @ ${today}`,
    });

    if ((result as { alreadyAwarded?: boolean }).alreadyAwarded) {
      revalidatePath("/", "layout");
      revalidatePath("/trainee");
      refreshStandings();
      return NextResponse.json({
        success: true,
        isCorrect: true,
        alreadyAwarded: true,
        message: `Correct answer! You already earned the XP for "${puzzle.title}" today.`,
        correctAnswer: puzzle.correctAnswer,
        explanation: puzzle.explanation,
        data: result,
      });
    }

    revalidatePath("/", "layout");
    revalidatePath("/trainee");
    refreshStandings();
    return NextResponse.json({
      success: true,
      isCorrect: true,
      message: `Correct answer! +${xpReward} XP awarded to your profile.`,
      // The solve row now exists, so revealing the answer here is safe.
      correctAnswer: puzzle.correctAnswer,
      explanation: puzzle.explanation,
      data: result,
    });
  } catch (error) {
    console.error("Daily Puzzle API Error:", error);
    return NextResponse.json(
      { error: "Your answer could not be saved. Please try again." },
      { status: 500 }
    );
  }
}

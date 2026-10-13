// src/app/api/puzzle/route.ts
// Daily Challenge check-in.
//
// The client only tells us WHICH puzzle was attempted and WHICH option was
// picked. The correct answer and the XP amount are resolved server-side from
// the canonical puzzle catalog — never from the request body — and the award
// is idempotent per (user, puzzle, day).
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { processDailyPuzzleSolve, XP_CONFIG } from "@/lib/xp-engine";
import { prisma } from "@/lib/prisma";
import { PuzzleCategory, Role } from "@prisma/client";
import { getServerTimeDate } from "@/lib/server-time";

export const dynamic = "force-dynamic";

function todayKey() {
  return getServerTimeDate().toISOString().slice(0, 10);
}

function serializePuzzle(puzzle: {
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
}) {
  return {
    ...puzzle,
    codeSnippet: puzzle.codeSnippet || undefined,
  };
}

export async function GET() {
  const puzzle = await prisma.dailyPuzzle.findUnique({ where: { date: todayKey() } });
  return NextResponse.json({ puzzle: puzzle ? serializePuzzle(puzzle) : null });
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }
  const body = await req.json();
  if (!body.title || !body.question || !Array.isArray(body.options) || !body.correctAnswer) {
    return NextResponse.json({ error: "Invalid puzzle payload" }, { status: 400 });
  }
  const date = todayKey();
  const puzzle = await prisma.dailyPuzzle.upsert({
    where: { date },
    update: {
      title: String(body.title),
      category: body.category as PuzzleCategory,
      question: String(body.question),
      codeSnippet: body.codeSnippet ? String(body.codeSnippet) : null,
      options: body.options.map(String),
      correctAnswer: String(body.correctAnswer),
      explanation: String(body.explanation || ""),
      xpReward: Math.min(20, Math.max(10, Number(body.xpReward) || 15)),
    },
    create: {
      id: typeof body.id === "string" ? body.id : undefined,
      date,
      title: String(body.title),
      category: body.category as PuzzleCategory,
      question: String(body.question),
      codeSnippet: body.codeSnippet ? String(body.codeSnippet) : null,
      options: body.options.map(String),
      correctAnswer: String(body.correctAnswer),
      explanation: String(body.explanation || ""),
      xpReward: Math.min(20, Math.max(10, Number(body.xpReward) || 15)),
    },
  });
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  return NextResponse.json({ puzzle: serializePuzzle(puzzle) });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { puzzleId, selectedOption } = body;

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
      return NextResponse.json({ error: "Unknown puzzle." }, { status: 404 });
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

    const result = await processDailyPuzzleSolve({
      userId: session.user.id,
      puzzleTitle: puzzle.title,
      date: today,
      xpReward,
      idempotencyKey: `${puzzle.id} @ ${today}`,
    });

    if ((result as { alreadyAwarded?: boolean }).alreadyAwarded) {
      revalidatePath("/", "layout");
      revalidatePath("/dashboard/trainee");
      revalidatePath("/trainee");
      revalidatePath("/scoreboard");
      return NextResponse.json({
        success: true,
        isCorrect: true,
        alreadyAwarded: true,
        message: `Correct answer! You already earned the XP for "${puzzle.title}" today.`,
        data: result,
      });
    }

    revalidatePath("/", "layout");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/trainee");
    revalidatePath("/scoreboard");
    return NextResponse.json({
      success: true,
      isCorrect: true,
      message: `Correct answer! +${xpReward} XP awarded to your profile.`,
      data: result,
    });
  } catch (error: any) {
    console.error("Daily Puzzle API Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process puzzle submission." },
      { status: 500 }
    );
  }
}

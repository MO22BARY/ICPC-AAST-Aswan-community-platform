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
import { INITIAL_MASTER_PUZZLES } from "@/lib/master-plan-data";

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

    // Resolve the puzzle (and its authoritative answer) server-side.
    const puzzle = INITIAL_MASTER_PUZZLES.find((p) => p.id === puzzleId);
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
    const today = new Date().toISOString().substring(0, 10);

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

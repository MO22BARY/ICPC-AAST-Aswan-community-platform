// src/app/api/puzzle/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { processDailyPuzzleSolve } from "@/lib/xp-engine";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { puzzleId, puzzleTitle, date, selectedOption, correctAnswer, xpReward = 15 } = body;

    if (!puzzleId || !selectedOption || !correctAnswer) {
      return NextResponse.json(
        { error: "Missing required fields: puzzleId, selectedOption, correctAnswer" },
        { status: 400 }
      );
    }

    const isCorrect = selectedOption.trim() === correctAnswer.trim();

    if (!isCorrect) {
      return NextResponse.json({
        success: false,
        isCorrect: false,
        message: "Incorrect answer. Analyze the code trace or algorithm complexity and try again!",
      });
    }

    // Award XP
    const result = await processDailyPuzzleSolve({
      userId: session.user.id,
      puzzleTitle: puzzleTitle || "Daily Challenge",
      date: date || new Date().toISOString().substring(0, 10),
      xpReward,
    });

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

// src/app/api/material/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { processLearningHubCheckIn } from "@/lib/xp-engine";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { materialId, level, week, topic, selectedOption, correctAnswer, xpReward = 15 } = body;

    if (!materialId || !selectedOption || !correctAnswer) {
      return NextResponse.json(
        { error: "Missing required fields: materialId, selectedOption, correctAnswer" },
        { status: 400 }
      );
    }

    const isCorrect = selectedOption.trim() === correctAnswer.trim();

    if (!isCorrect) {
      return NextResponse.json({
        success: false,
        isCorrect: false,
        message: "Incorrect answer. Review the slides, records, and tips for this week's topic and retry.",
      });
    }

    const result = await processLearningHubCheckIn({
      userId: session.user.id,
      level: Number(level) || 1,
      week: Number(week) || 1,
      topic: topic || "Weekly Topic",
      xpReward,
    });

    return NextResponse.json({
      success: true,
      isCorrect: true,
      message: `Check-in passed! You earned +${xpReward} XP for mastering Week ${week}: ${topic}.`,
      data: result,
    });
  } catch (error: any) {
    console.error("Material Check-in API Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process check-in." },
      { status: 500 }
    );
  }
}

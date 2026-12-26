// src/app/api/material/route.ts
// Learning Hub weekly check-in.
//
// The client only tells us WHICH material was attempted and WHICH option was
// picked. The correct MCQ answer, level, week, topic and XP reward all come
// from the server-side catalog — never from the request body — and the award
// is idempotent per (user, material).
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { authOptions } from "@/lib/auth";
import { processLearningHubCheckIn, XP_CONFIG } from "@/lib/xp-engine";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/roles";
import { deriveSquadLevel } from "@/lib/squad-level";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const { materialId, selectedOption } = (body ?? {}) as {
      materialId?: unknown;
      selectedOption?: unknown;
    };

    if (!materialId || typeof materialId !== "string" || !selectedOption) {
      return NextResponse.json(
        { error: "Missing required fields: materialId, selectedOption" },
        { status: 400 }
      );
    }

    // Resolve the material and authoritative answer from PostgreSQL.
    const stored = await prisma.material.findUnique({ where: { id: materialId } });
    const material = stored
      ? {
          id: stored.id,
          level: stored.level,
          week: stored.week,
          topic: stored.title,
          mcqAnswer: stored.mcqAnswer,
          xpReward: stored.xpReward,
        }
      : null;
    if (!material) {
      return NextResponse.json({ error: "Unknown learning material." }, { status: 404 });
    }

    // Enforce level scoping: non-staff trainees can only check in on their own level's materials.
    if (!isStaff(session.user.role)) {
      const viewer = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { squad: { select: { name: true } } },
      });
      const viewerLevel = deriveSquadLevel(viewer?.squad?.name);
      if (viewerLevel === null || viewerLevel !== material.level) {
        return NextResponse.json(
          { error: "Forbidden — this material belongs to a different training level." },
          { status: 403 }
        );
      }
    }

    if (!material.mcqAnswer.trim()) {
      return NextResponse.json({ error: "This material has no check-in question." }, { status: 400 });
    }

    const isCorrect =
      typeof selectedOption === "string" &&
      selectedOption.trim() === material.mcqAnswer.trim();

    if (!isCorrect) {
      return NextResponse.json({
        success: false,
        isCorrect: false,
        message: "Incorrect answer. Review the slides, records, and tips for this week's topic and retry.",
      });
    }

    const xpReward =
      Number(material.xpReward) > 0 ? Number(material.xpReward) : XP_CONFIG.LEARNING_HUB_CHECKIN;

    await prisma.materialSolve.createMany({
      data: { materialId: material.id, userId: session.user.id },
      skipDuplicates: true,
    });

    const result = await processLearningHubCheckIn({
      userId: session.user.id,
      level: material.level,
      week: material.week,
      topic: material.topic,
      xpReward,
      idempotencyKey: material.id,
    });

    if ((result as { alreadyAwarded?: boolean }).alreadyAwarded) {
      return NextResponse.json({
        success: true,
        isCorrect: true,
        alreadyAwarded: true,
        message: `Check-in already completed for Week ${material.week}: ${material.topic}.`,
        data: result,
      });
    }

    revalidatePath("/", "layout");
    revalidatePath("/trainee");
    revalidatePath("/admin");
    refreshStandings();

    return NextResponse.json({
      success: true,
      isCorrect: true,
      message: `Check-in passed! You earned +${xpReward} XP for mastering Week ${material.week}: ${material.topic}.`,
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

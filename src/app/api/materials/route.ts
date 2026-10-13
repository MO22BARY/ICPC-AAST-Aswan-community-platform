// src/app/api/materials/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { Role } from "@prisma/client";
import { INITIAL_MASTER_MATERIALS, MasterMaterialWeek } from "@/lib/master-plan-data";

// In-memory runtime storage fallback for server sessions
let serverMaterialsCache: MasterMaterialWeek[] = [...INITIAL_MASTER_MATERIALS];

export async function GET() {
  return NextResponse.json({
    materials: serverMaterialsCache,
    total: serverMaterialsCache.length,
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
    }

    const body = await req.json();
    const {
      level,
      week,
      topic,
      description = "",
      slidesUrl = "",
      recordUrl = "",
      tips = [],
      mcqQuestion = "",
      mcqOptions = [],
      mcqAnswer = "",
      xpReward = 15,
      group,
    } = body;

    if (!topic || week === undefined || level === undefined) {
      return NextResponse.json(
        { error: "Missing required fields: topic, week, and level." },
        { status: 400 }
      );
    }

    const defaultGroup =
      group ||
      (Number(level) === 0
        ? "Beginners (Level 0)"
        : Number(level) === 0.5
        ? "Level 0.5 (Accelerated)"
        : "Intermediate (Level 1)");

    const newMaterial: MasterMaterialWeek = {
      id: `mat_l${String(level).replace(".", "")}_w${week}_${Date.now()}`,
      group: defaultGroup,
      level: Number(level),
      week: Number(week),
      topic: String(topic).trim(),
      description: String(description || "").trim(),
      slidesUrl: String(slidesUrl || "").trim(),
      recordUrl: String(recordUrl || "").trim(),
      tips: Array.isArray(tips) ? tips : [],
      mcqQuestion: String(mcqQuestion || "").trim(),
      mcqOptions: Array.isArray(mcqOptions) && mcqOptions.length > 0 ? mcqOptions : ["Option A", "Option B", "Option C", "Option D"],
      mcqAnswer: String(mcqAnswer || "").trim(),
      xpReward: Number(xpReward) || 15,
    };

    serverMaterialsCache = [newMaterial, ...serverMaterialsCache];

    revalidatePath("/", "layout");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/dashboard/admin");
    revalidatePath("/trainee");
    revalidatePath("/admin");

    return NextResponse.json({
      success: true,
      material: newMaterial,
      message: `Topic for Week ${week} successfully created.`,
    });
  } catch (error: any) {
    console.error("POST /api/materials error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create material topic." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
    }

    const body = await req.json();
    const { id, ...changes } = body;

    if (!id) {
      return NextResponse.json({ error: "Material id is required for updating." }, { status: 400 });
    }

    const index = serverMaterialsCache.findIndex((m) => m.id === id);
    if (index === -1) {
      // If not found in server cache, add it
      const updated: MasterMaterialWeek = {
        id,
        group: changes.group || "Training Group",
        level: Number(changes.level ?? 0),
        week: Number(changes.week ?? 1),
        topic: String(changes.topic ?? "Topic"),
        description: String(changes.description ?? ""),
        slidesUrl: String(changes.slidesUrl ?? ""),
        recordUrl: String(changes.recordUrl ?? ""),
        tips: changes.tips || [],
        mcqQuestion: String(changes.mcqQuestion ?? ""),
        mcqOptions: changes.mcqOptions || [],
        mcqAnswer: String(changes.mcqAnswer ?? ""),
        xpReward: Number(changes.xpReward ?? 15),
      };
      serverMaterialsCache.push(updated);
      return NextResponse.json({ success: true, material: updated });
    }

    serverMaterialsCache[index] = {
      ...serverMaterialsCache[index],
      ...changes,
    };

    revalidatePath("/", "layout");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/dashboard/admin");
    revalidatePath("/trainee");
    revalidatePath("/admin");

    return NextResponse.json({
      success: true,
      material: serverMaterialsCache[index],
      message: "Material updated successfully.",
    });
  } catch (error: any) {
    console.error("PUT /api/materials error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update material topic." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Material id is required." }, { status: 400 });
    }

    serverMaterialsCache = serverMaterialsCache.filter((m) => m.id !== id);

    revalidatePath("/", "layout");
    revalidatePath("/dashboard/trainee");
    revalidatePath("/dashboard/admin");
    revalidatePath("/trainee");
    revalidatePath("/admin");

    return NextResponse.json({
      success: true,
      message: "Material deleted successfully.",
    });
  } catch (error: any) {
    console.error("DELETE /api/materials error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to delete material topic." },
      { status: 500 }
    );
  }
}

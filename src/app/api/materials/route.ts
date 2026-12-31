import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage, isStaff } from "@/lib/roles";
import { isAuthorableLevel } from "@/lib/squad-level";
import { refreshStandings } from "@/lib/standings-cache";
import { loadTrainingScope } from "@/lib/training-scope";
import { moveMaterialXpTx } from "@/lib/xp-engine";
import { isHttpUrl } from "@/lib/safe-url";

// An empty string means "no link"; anything else must be http(s) because the
// learning hub renders it as an anchor href.
const linkField = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) => value === "" || isHttpUrl(value), "Use a full http(s) link.");


export const dynamic = "force-dynamic";

const materialSchema = z.object({
  group: z.string().min(2).max(120),
  level: z.number().refine(isAuthorableLevel, "Level must be 1 or 2"),
  camp: z.boolean(),
  week: z.number().int().positive(),
  topic: z.string().min(2).max(200),
  description: z.string().max(5000).optional(),
  slidesUrl: linkField(1000).optional(),
  recordUrl: linkField(1000).optional(),
  tips: z.array(z.object({
    title: z.string(),
    codeSnippet: z.string().optional(),
    notes: z.string(),
  })).default([]),
  mcqQuestion: z.string().default(""),
  mcqOptions: z.array(z.string()).default([]),
  mcqAnswer: z.string().default(""),
  xpReward: z.number().int().min(1).max(100).default(15),
});

function serialize(
  material: {
    id: string;
    group: string;
    level: number;
    camp: boolean;
    week: number;
    title: string;
    description: string | null;
    slidesUrl: string | null;
    recordUrl: string | null;
    tips: string | null;
    mcqQuestion: string;
    mcqOptions: string[];
    mcqAnswer: string;
    xpReward: number;
  },
  includeAnswer: boolean
) {
  let tips: unknown[] = [];
  try {
    tips = material.tips ? JSON.parse(material.tips) : [];
  } catch {
    tips = [];
  }
  return {
    id: material.id,
    group: material.group,
    level: material.level,
    camp: material.camp,
    week: material.week,
    topic: material.title,
    description: material.description || "",
    slidesUrl: material.slidesUrl || "",
    recordUrl: material.recordUrl || "",
    tips,
    mcqQuestion: material.mcqQuestion,
    mcqOptions: material.mcqOptions,
    ...(includeAnswer ? { mcqAnswer: material.mcqAnswer } : {}),
    xpReward: material.xpReward,
  };
}

// The learning hub is run by the Admin and the Training role.
async function requireLearningStaff() {
  const session = await getServerSession(authOptions);
  return canManage(session?.user.role, "learning") ? session : null;
}

// GET /api/materials — a trainee's own topics; every topic for staff, unless they ask for `mine`.
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ materials: [], total: 0 });
  }

  const maySeeAnswers = canManage(session.user.role, "learning");
  let where: Prisma.MaterialWhereInput = {};
  if (!isStaff(session.user.role) || request.nextUrl.searchParams.has("mine")) {
    where = { OR: (await loadTrainingScope(session.user.id)).parts };
  }

  const materials = await prisma.material.findMany({
    where,
    orderBy: [{ camp: "desc" }, { level: "asc" }, { week: "asc" }],
  });
  return NextResponse.json({
    materials: materials.map((m) => serialize(m, maySeeAnswers)),
    total: materials.length,
  });
}

export async function POST(request: NextRequest) {
  if (!(await requireLearningStaff())) {
    return NextResponse.json({ error: "Forbidden — Admin and Training only" }, { status: 403 });
  }
  const parsed = materialSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;
  try {
    const material = await prisma.material.create({
      data: {
        group: data.group,
        level: data.level,
        camp: data.camp,
        week: data.week,
        title: data.topic,
        description: data.description,
        slidesUrl: data.slidesUrl,
        recordUrl: data.recordUrl,
        tips: JSON.stringify(data.tips),
        mcqQuestion: data.mcqQuestion,
        mcqOptions: data.mcqOptions,
        mcqAnswer: data.mcqAnswer,
        xpReward: data.xpReward,
      },
    });
    revalidatePath("/", "layout");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    return NextResponse.json({ success: true, material: serialize(material, true) }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { error: `Week ${data.week} for Level ${data.level} already exists in that season.` },
        { status: 409 }
      );
    }
    throw err;
  }
}

export async function PUT(request: NextRequest) {
  if (!(await requireLearningStaff())) {
    return NextResponse.json({ error: "Forbidden — Admin and Training only" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const id = body && typeof body === "object" && typeof (body as { id?: unknown }).id === "string"
    ? (body as { id: string }).id
    : "";
  const parsed = materialSchema.partial().safeParse(body);
  if (!id || !parsed.success) {
    return NextResponse.json({ error: parsed.success ? "Material id is required" : parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;
  try {
    const material = await prisma.$transaction(async (tx) => {
      const before = await tx.material.findUnique({ where: { id }, select: { camp: true } });
      if (before && data.camp !== undefined && data.camp !== before.camp) {
        await moveMaterialXpTx(tx, id, data.camp);
      }
      return tx.material.update({
        where: { id },
        data: {
          ...(data.group !== undefined ? { group: data.group } : {}),
          ...(data.level !== undefined ? { level: data.level } : {}),
          ...(data.camp !== undefined ? { camp: data.camp } : {}),
          ...(data.week !== undefined ? { week: data.week } : {}),
          ...(data.topic !== undefined ? { title: data.topic } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.slidesUrl !== undefined ? { slidesUrl: data.slidesUrl } : {}),
          ...(data.recordUrl !== undefined ? { recordUrl: data.recordUrl } : {}),
          ...(data.tips !== undefined ? { tips: JSON.stringify(data.tips) } : {}),
          ...(data.mcqQuestion !== undefined ? { mcqQuestion: data.mcqQuestion } : {}),
          ...(data.mcqOptions !== undefined ? { mcqOptions: data.mcqOptions } : {}),
          ...(data.mcqAnswer !== undefined ? { mcqAnswer: data.mcqAnswer } : {}),
          ...(data.xpReward !== undefined ? { xpReward: data.xpReward } : {}),
        },
      });
    });
    if (data.camp !== undefined) refreshStandings();
    revalidatePath("/", "layout");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    return NextResponse.json({ success: true, material: serialize(material, true) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return NextResponse.json({ error: "Learning material not found." }, { status: 404 });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { error: "Another material of that season already uses that level and week." },
        { status: 409 }
      );
    }
    throw err;
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await requireLearningStaff())) {
    return NextResponse.json({ error: "Forbidden — Admin and Training only" }, { status: 403 });
  }
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Material id is required" }, { status: 400 });
  try {
    await prisma.material.delete({ where: { id } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return NextResponse.json({ error: "Learning material not found." }, { status: 404 });
    }
    throw err;
  }
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/trainee");
  return NextResponse.json({ success: true });
}

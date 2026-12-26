// src/app/api/settings/season/route.ts
// Admin-managed Winter Camp scoreboard start date.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";
import { getWinterCampStartDate, isValidSeasonDate, WINTER_CAMP_START_KEY } from "@/lib/season";

export const dynamic = "force-dynamic";

const seasonSchema = z.object({
  winterCampStartDate: z
    .string()
    .trim()
    .refine(isValidSeasonDate, "Pick a real date (YYYY-MM-DD).")
    .nullable(),
});

export async function GET() {
  const winterCampStartDate = await getWinterCampStartDate();
  return NextResponse.json({ winterCampStartDate });
}

export async function PUT(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "staff")) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const raw =
    body && typeof body === "object"
      ? (body as { winterCampStartDate?: unknown }).winterCampStartDate
      : undefined;
  const normalized = typeof raw === "string" && raw.trim() === "" ? null : raw;

  const parsed = seasonSchema.safeParse({ winterCampStartDate: normalized });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const nextDate = parsed.data.winterCampStartDate;
  try {
    if (nextDate === null) {
      await prisma.platformSetting
        .delete({ where: { key: WINTER_CAMP_START_KEY } })
        .catch((err: unknown) => {
          if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
            return null;
          }
          throw err;
        });
    } else {
      await prisma.platformSetting.upsert({
        where: { key: WINTER_CAMP_START_KEY },
        update: { value: nextDate },
        create: { key: WINTER_CAMP_START_KEY, value: nextDate },
      });
    }
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2021") {
      return NextResponse.json(
        { error: "Database migration pending — run `prisma migrate deploy` first." },
        { status: 503 }
      );
    }
    throw err;
  }

  revalidatePath("/", "layout");
  refreshStandings();
  revalidatePath("/admin");
  revalidatePath("/trainee");

  return NextResponse.json({ success: true, winterCampStartDate: nextDate });
}

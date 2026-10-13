// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  cfHandle: z.string().min(3).max(40).optional().or(z.literal("")),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { name, email, password, cfHandle } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    // A Codeforces handle can only ever be linked to one account
    // (@@unique([platform, handle])) — reject the claim up front with a clear
    // message instead of letting Prisma throw a raw 500 later.
    const handle = cfHandle?.trim();
    if (handle) {
      const claimed = await prisma.platformHandle.findFirst({
        where: { platform: "CODEFORCES", handle: { equals: handle, mode: "insensitive" } },
        select: { userId: true },
      });
      if (claimed) {
        return NextResponse.json(
          { error: "That Codeforces handle is already linked to another account." },
          { status: 409 }
        );
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // New signups always land as TRAINEE; promotion to ADMIN is an explicit admin action.
    const user = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role: "TRAINEE",
        ...(handle
          ? {
              cfHandle: handle,
              platformHandles: {
                create: {
                  platform: "CODEFORCES",
                  handle,
                },
              },
            }
          : {}),
      },
      select: { id: true, name: true, email: true, role: true },
    });

    revalidatePath("/", "layout");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    // Race with a concurrent identical signup (email or handle unique index).
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { error: "An account with this email or Codeforces handle already exists." },
        { status: 409 }
      );
    }
    console.error("[REGISTER_ERROR]", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

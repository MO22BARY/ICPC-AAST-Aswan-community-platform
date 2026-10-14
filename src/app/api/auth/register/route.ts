// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { randomBytes } from "crypto";
import { isEmailVerificationConfigured, sendVerificationEmail } from "@/lib/email";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

export async function POST(request: NextRequest) {
  let createdUserId: string | undefined;
  let createdToken: string | undefined;
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { name, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    if (!isEmailVerificationConfigured()) {
      return NextResponse.json(
        { error: "Registration is temporarily unavailable: email verification is not configured." },
        { status: 503 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const token = randomBytes(32).toString("hex");

    // New signups always land as TRAINEE; promotion to ADMIN is an explicit admin action.
    const user = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role: "TRAINEE",
      },
      select: { id: true, name: true, email: true, role: true },
    });
    createdUserId = user.id;
    await prisma.verificationToken.create({
      data: { identifier: normalizedEmail, token, expires: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    });
    createdToken = token;
    await sendVerificationEmail(normalizedEmail, name, token);

    revalidatePath("/", "layout");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    return NextResponse.json({ user, verificationRequired: true }, { status: 201 });
  } catch (err) {
    if (createdToken) {
      await prisma.verificationToken.delete({ where: { token: createdToken } }).catch(() => undefined);
    }
    if (createdUserId) {
      await prisma.user.delete({ where: { id: createdUserId } }).catch((cleanupError) => {
        console.error("[REGISTER_CLEANUP_ERROR]", cleanupError);
      });
    }
    // Race with a concurrent identical signup (email or handle unique index).
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }
    if (err instanceof Error && err.message.includes("verification email")) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    console.error("[REGISTER_ERROR]", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

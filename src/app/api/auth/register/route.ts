// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, clientKey } from "@/lib/rate-limit";
import { refreshStandings } from "@/lib/standings-cache";
import { COMMUNITY } from "@/config/community";

/** Per address and hour. The campus network puts a whole hall of new members behind one address. */
const REGISTRATIONS_PER_ADDRESS = 300;

const registerSchema = z.object({
  username: z.string().min(3).max(30).regex(/^[A-Za-z0-9_]+$/),
  password: z.string().min(8).max(100),
});

export async function POST(request: NextRequest) {
  try {
    const limit = checkRateLimit(`register:${clientKey(request)}`, REGISTRATIONS_PER_ADDRESS, 60 * 60 * 1000);
    if (!limit.ok) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const username = parsed.data.username.trim();
    // Sign-in ignores case, so "Omar" and "omar" would share one door.
    const taken = await prisma.user.findFirst({
      where: { username: { equals: username, mode: "insensitive" } },
      select: { id: true },
    });
    // The founder's name carries staff powers, so only `db:seed` ever creates it.
    if (taken || username.toLowerCase() === COMMUNITY.founderUsername.toLowerCase()) {
      return NextResponse.json({ error: "That username is already taken." }, { status: 409 });
    }
    const user = await prisma.user.create({
      data: {
        username,
        name: username,
        email: `${username.toLowerCase()}@local.icpc-aast.invalid`,
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
        role: "TRAINEE",
        emailVerified: true,
      },
      select: { id: true, username: true, name: true, role: true },
    });
    refreshStandings();
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("[REGISTER_ERROR]", err);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json({ error: "That username is already taken." }, { status: 409 });
    }
    return NextResponse.json({ error: "Unable to create account. Please try again." }, { status: 500 });
  }
}

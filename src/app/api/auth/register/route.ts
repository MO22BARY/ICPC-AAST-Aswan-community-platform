// src/app/api/auth/register/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { issueMagicLink } from "@/lib/magic-link";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const result = await issueMagicLink(parsed.data.email, parsed.data.name);
    return NextResponse.json({ ...result, verificationRequired: true }, { status: 201 });
  } catch (err) {
    console.error("[REGISTER_ERROR]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unable to send sign-in email." }, { status: 503 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { issueMagicLink } from "@/lib/magic-link";

const requestSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(80).optional(),
});

export async function POST(request: NextRequest) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    const result = await issueMagicLink(parsed.data.email, parsed.data.name);
    return NextResponse.json({ success: true, email: result.email });
  } catch (error) {
    console.error("[MAGIC_LINK_ERROR]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to send sign-in email." },
      { status: 503 }
    );
  }
}

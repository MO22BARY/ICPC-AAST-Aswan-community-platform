// src/app/api/camp/route.ts
// Camp registration as a member sees it: is it open, and where does my own request stand.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { campRequestSchema } from "@/lib/camp";
import {
  CampError,
  getCampCalendar,
  readCamp,
  readCampSettings,
  sendCampRequest,
  withdrawCampRequest,
} from "@/lib/camp-store";
import { checkRateLimit } from "@/lib/rate-limit";
import { refreshStandings } from "@/lib/standings-cache";

export const dynamic = "force-dynamic";

const SENDS_PER_HOUR = 20;

// GET /api/camp -> anybody; a guest gets the dates only.
export async function GET() {
  const session = await getServerSession(authOptions);
  return NextResponse.json(await readCamp(session?.user?.id ?? null, await getCampCalendar()));
}

// POST /api/camp -> send a request, or correct the one that waits.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to register." }, { status: 401 });

  const limit = checkRateLimit(`camp:${session.user.id}`, SENDS_PER_HOUR, 60 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many changes. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const parsed = campRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

  try {
    await sendCampRequest(session.user.id, parsed.data, await readCampSettings());
  } catch (err) {
    if (err instanceof CampError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
  // The request carries the member's full name, which every board shows.
  revalidatePath("/", "layout");
  refreshStandings();
  return NextResponse.json({ success: true });
}

// DELETE /api/camp -> take a waiting request back.
export async function DELETE() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await withdrawCampRequest(session.user.id);
  } catch (err) {
    if (err instanceof CampError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
  return NextResponse.json({ success: true });
}

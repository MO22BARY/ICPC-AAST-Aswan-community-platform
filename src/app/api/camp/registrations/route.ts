// src/app/api/camp/registrations/route.ts
// The camp requests and their answers, for whoever runs the groups (Admin and Operation).
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { NEW_CAMP_SETTINGS } from "@/lib/camp";
import {
  acceptCampRequests,
  CampError,
  forgetCampNumbers,
  listCampRequests,
  listNotRegistered,
  readCampSettings,
  rejectCampRequest,
  reopenCampRequest,
} from "@/lib/camp-store";
import { canManage } from "@/lib/roles";
import { isAuthorableLevel } from "@/lib/squad-level";
import { refreshStandings } from "@/lib/standings-cache";

export const dynamic = "force-dynamic";

const MAX_AT_ONCE = 300;

const answerSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("accept"),
    ids: z.array(z.string().cuid()).min(1).max(MAX_AT_ONCE),
    level: z.number().refine(isAuthorableLevel, "Pick Level 1 or Level 2."),
  }),
  z.object({
    action: z.literal("reject"),
    id: z.string().cuid(),
    reason: z.string().trim().min(3, "Write a short reason, so they know what to fix.").max(300),
  }),
  z.object({ action: z.literal("reopen"), id: z.string().cuid() }),
]);

async function reviewerId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id && canManage(session.user.role, "camp") ? session.user.id : null;
}

const forbidden = () => NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });

export async function GET() {
  if (!(await reviewerId())) return forbidden();
  const settings = (await readCampSettings()) ?? NEW_CAMP_SETTINGS;
  const [requests, missing] = await Promise.all([listCampRequests(settings), listNotRegistered()]);
  return NextResponse.json({ settings, requests, missing });
}

export async function PATCH(request: NextRequest) {
  const reviewer = await reviewerId();
  if (!reviewer) return forbidden();
  const parsed = answerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const answer = parsed.data;
  let accepted: number | undefined;
  try {
    if (answer.action === "accept") accepted = await acceptCampRequests(answer.ids, answer.level, reviewer);
    else if (answer.action === "reject") await rejectCampRequest(answer.id, answer.reason, reviewer);
    else await reopenCampRequest(answer.id);
  } catch (err) {
    if (err instanceof CampError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }

  if (answer.action !== "reject") {
    revalidatePath("/", "layout");
    refreshStandings();
  }
  return NextResponse.json({ success: true, accepted });
}

// DELETE -> forget every WhatsApp number, once the camp is over.
export async function DELETE() {
  if (!(await reviewerId())) return forbidden();
  return NextResponse.json({ cleared: await forgetCampNumbers() });
}

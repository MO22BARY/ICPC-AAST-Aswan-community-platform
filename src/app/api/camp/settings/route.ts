// src/app/api/camp/settings/route.ts
// When camp registration is open, the chats of the accepted, and what Level 2 asks for.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { campSettingsSchema } from "@/lib/camp";
import { saveCampSettings } from "@/lib/camp-store";
import { canManage } from "@/lib/roles";
import { refreshStandings } from "@/lib/standings-cache";

export async function PUT(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "camp")) {
    return NextResponse.json({ error: "Forbidden — Admin and Operation only" }, { status: 403 });
  }
  const parsed = campSettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  await saveCampSettings(parsed.data);
  refreshStandings();
  return NextResponse.json({ settings: parsed.data });
}

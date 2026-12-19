// src/app/api/contests/[id]/end/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canManageContests } from "@/lib/roles";
import { syncAndMaybeFinalizeContest } from "@/lib/contest-sync";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  context: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageContests(session.user.role)) {
    return NextResponse.json({ error: "Forbidden — staff only." }, { status: 403 });
  }

  const result = await syncAndMaybeFinalizeContest(context.params.id, { forceEnd: true });
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}

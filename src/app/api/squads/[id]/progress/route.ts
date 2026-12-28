// src/app/api/squads/[id]/progress/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadGroupProgress } from "@/lib/group-progress";
import { canManage } from "@/lib/roles";

// GET /api/squads/[id]/progress: attendance, solves and handles of one group, for staff.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !canManage(session.user.role, "progress")) {
    return NextResponse.json({ error: "Forbidden — staff only" }, { status: 403 });
  }

  const progress = await loadGroupProgress((await params).id);
  if (!progress) return NextResponse.json({ error: "This group no longer exists." }, { status: 404 });
  return NextResponse.json(progress);
}

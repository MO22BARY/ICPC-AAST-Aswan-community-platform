// src/app/api/sheets/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";

// DELETE /api/sheets/[id] - Admin and Scientific
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canManage(session.user.role, "sheets")) {
    return NextResponse.json(
      { error: "Forbidden — Admin or Scientific privileges required to remove sheets" },
      { status: 403 }
    );
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Sheet ID is required" }, { status: 400 });
  }

  try {
    const existing = await prisma.sheet.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Sheet not found" }, { status: 404 });
    }

    await prisma.sheet.delete({
      where: { id },
    });

    revalidatePath("/", "layout");
    revalidatePath("/trainee/roadmap");
    revalidatePath("/admin");
    revalidatePath("/trainee");
    refreshStandings();

    return NextResponse.json({ success: true, removedId: id });
  } catch (error: any) {
    console.error("Error removing sheet:", error);
    return NextResponse.json(
      { error: "Failed to delete sheet from database" },
      { status: 500 }
    );
  }
}

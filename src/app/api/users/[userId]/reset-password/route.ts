// src/app/api/users/[userId]/reset-password/route.ts
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { authOptions } from "@/lib/auth";
import { FOUNDER_USERNAME, isFounder } from "@/lib/founder";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";
import { Role } from "@prisma/client";

// Generates a readable-but-random temporary password, e.g. "swift-falcon-4821"
function generateTempPassword(): string {
  const words = [
    "swift", "brave", "quiet", "sharp", "bold", "calm", "quick", "keen",
    "falcon", "tiger", "otter", "eagle", "wolf", "lynx", "hawk", "raven",
  ];
  const w1 = words[crypto.randomInt(0, words.length)];
  const w2 = words[crypto.randomInt(0, words.length)];
  const num = crypto.randomInt(1000, 9999);
  return `${w1}-${w2}-${num}`;
}

export async function POST(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // The role is read back from the row, not trusted from the token.
  const editor = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { username: true, role: true },
  });
  if (!editor || !canManage(editor.role, "staff")) {
    return NextResponse.json({ error: "Forbidden — Admins only" }, { status: 403 });
  }

  const targetUser = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!targetUser) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  // One compromised admin could otherwise reset the founder — or a fellow admin —
  // and walk away with the whole community. Both are the founder's to recover.
  if (isFounder(targetUser.username)) {
    return NextResponse.json(
      { error: `The ${FOUNDER_USERNAME} account is not reset from here.` },
      { status: 403 }
    );
  }
  if (targetUser.role === Role.ADMIN && !isFounder(editor.username)) {
    return NextResponse.json(
      { error: `Only ${FOUNDER_USERNAME} resets another admin's password.` },
      { status: 403 }
    );
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 12);

  await prisma.user.update({
    where: { id: targetUser.id },
    data: { passwordHash },
  });

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  // Return the plaintext temp password ONCE — it is never stored or logged.
  return NextResponse.json({ success: true, tempPassword });
}

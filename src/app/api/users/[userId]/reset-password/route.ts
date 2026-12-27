// src/app/api/users/[userId]/reset-password/route.ts
// The way back in for a member whose Codeforces handle is not verified: an Admin sets a
// temporary password and hands it over.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { passwordResetBlockReason } from "@/lib/roles";

const WORDS = [
  "swift", "brave", "quiet", "sharp", "bold", "calm", "quick", "keen",
  "falcon", "tiger", "otter", "eagle", "wolf", "lynx", "hawk", "raven",
];

/** Random, and easy to read out loud across a lab: "swift-falcon-otter-4821". */
function generateTempPassword(): string {
  const words = Array.from({ length: 3 }, () => WORDS[crypto.randomInt(WORDS.length)]);
  return [...words, crypto.randomInt(1000, 10000)].join("-");
}

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ userId: string }> }
) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Both rows are read back, never trusted from the token.
  const who = { id: true, username: true, role: true };
  const [editor, target] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id }, select: who }),
    prisma.user.findUnique({ where: { id: params.userId }, select: who }),
  ]);
  if (!editor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });
  const blocked = passwordResetBlockReason(editor, target);
  if (blocked) return NextResponse.json({ error: blocked }, { status: 403 });

  const tempPassword = generateTempPassword();
  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash: await bcrypt.hash(tempPassword, 12) },
  });

  // Answered once: only its hash is kept.
  return NextResponse.json({ tempPassword });
}

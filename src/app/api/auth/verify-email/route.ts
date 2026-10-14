import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const email = request.nextUrl.searchParams.get("email")?.toLowerCase();
  if (!token || !email) return NextResponse.json({ error: "Invalid verification link." }, { status: 400 });

  const record = await prisma.verificationToken.findUnique({
    where: { token },
  });
  if (!record || record.identifier !== email || record.expires <= new Date()) {
    return NextResponse.json({ error: "This verification link is invalid or expired." }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.user.update({ where: { email }, data: { emailVerified: true } }),
    prisma.verificationToken.delete({ where: { token } }),
  ]);
  return NextResponse.json({ verified: true });
}

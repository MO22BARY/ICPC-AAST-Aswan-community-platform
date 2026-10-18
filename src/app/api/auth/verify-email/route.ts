import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, clientKey } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const limit = checkRateLimit(`verify-email:${clientKey(request)}`, 30, 60 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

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

import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { isEmailVerificationConfigured, sendMagicLinkEmail } from "@/lib/email";

export async function issueMagicLink(email: string, name?: string) {
  if (!isEmailVerificationConfigured()) {
    throw new Error("Email verification is not configured. Set RESEND_API_KEY, EMAIL_FROM, and NEXTAUTH_URL.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  let createdUser = false;

  if (!user) {
    if (!name) throw new Error("Name is required for a new account.");
    user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash: randomBytes(32).toString("hex"),
        role: "TRAINEE",
      },
    });
    createdUser = true;
  }

  await prisma.verificationToken.deleteMany({ where: { identifier: `magic:${normalizedEmail}` } });
  const token = randomBytes(32).toString("hex");
  await prisma.verificationToken.create({
    data: {
      identifier: `magic:${normalizedEmail}`,
      token,
      expires: new Date(Date.now() + 15 * 60 * 1000),
    },
  });

  try {
    await sendMagicLinkEmail(normalizedEmail, user.name, token);
  } catch (error) {
    await prisma.verificationToken.delete({ where: { token } }).catch(() => undefined);
    if (createdUser) {
      await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
    }
    throw error;
  }

  return { email: normalizedEmail };
}

// src/app/api/auth/forgot-password/route.ts
// Self-service password reset for accounts with a verified Codeforces handle.
//
// Because the platform sends no email, ownership is proven the same way handle
// verification proves it: the server assigns a random Codeforces problem + 5-min
// window (stored under the `PWV1:` prefix in `User.verificationCode`), the user
// submits a Compilation Error on Codeforces, and we confirm it via `user.status`.
//
// Security rules:
//   - Requires a verified Codeforces handle; missing or unverified accounts return
//     the same generic fallback response on `start` to avoid username enumeration.
//   - Only the browser that started a reset can finish it: `start` hands out a secret key
//     and `confirm` needs it back. The username alone would let anybody who knows it set
//     the password while its owner is busy proving the handle.
//   - Rate-limited per IP and per username.
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { fetchRecentUserStatus } from "@/lib/codeforces";
import {
  VERIFICATION_WINDOW_SECONDS,
  buildVerificationProblemUrl,
  buildVerificationSubmitUrl,
  decodeVerificationChallenge,
  encodeVerificationChallenge,
  findVerificationProblem,
  matchVerificationSubmission,
  pickVerificationProblem,
} from "@/lib/handle-verification";
import { checkRateLimit, clearRateLimit, clientKey } from "@/lib/rate-limit";
import { COMMUNITY } from "@/config/community";

const SAMPLE_RESET_SNIPPET = `// ${COMMUNITY.name} — password reset verification
// Submit this snippet to trigger an intentional Compilation Error (CE).
PASSWORD_RESET_COMPILE_ERROR;`;

const startSchema = z.object({
  action: z.literal("start"),
  username: z.string().trim().min(3).max(30),
});

const confirmSchema = z.object({
  action: z.literal("confirm"),
  username: z.string().trim().min(3).max(30),
  resetKey: z.string().max(100),
  newPassword: z.string().min(8, "Password must be at least 8 characters.").max(100),
});

const hashKey = (key: string) => crypto.createHash("sha256").update(key).digest("hex");

const GENERIC_FALLBACK_MESSAGE =
  "Self-service password reset is available for accounts with a verified Codeforces handle. If your handle isn't verified yet, ask an Admin on Discord or in the lab to generate a temporary password.";

export async function POST(request: NextRequest) {
  try {
    const ip = clientKey(request);
    const ipLimit = checkRateLimit(`forgot-ip:${ip}`, 15, 15 * 60 * 1000);
    if (!ipLimit.ok) {
      return NextResponse.json(
        { error: "Too many password reset requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => null);
    const action = body && typeof body === "object" ? (body as { action?: unknown }).action : null;

    // ========================================================
    // ACTION 1: START PASSWORD RESET CHALLENGE
    // ========================================================
    if (action === "start") {
      const parsed = startSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Enter a valid username." }, { status: 400 });
      }

      const cleanUsername = parsed.data.username;
      const userLimit = checkRateLimit(
        `forgot-start:${cleanUsername.toLowerCase()}`,
        5,
        15 * 60 * 1000
      );
      if (!userLimit.ok) {
        return NextResponse.json(
          { error: "Too many reset attempts for this account. Please wait a few minutes." },
          { status: 429, headers: { "Retry-After": String(userLimit.retryAfterSeconds) } }
        );
      }

      const user = await prisma.user.findFirst({
        where: { username: { equals: cleanUsername, mode: "insensitive" } },
        select: {
          id: true,
          username: true,
          cfHandle: true,
          isVerified: true,
        },
      });

      if (!user || !user.isVerified || !user.cfHandle) {
        return NextResponse.json({
          success: true,
          canSelfReset: false,
          message: GENERIC_FALLBACK_MESSAGE,
        });
      }

      const problem = pickVerificationProblem();
      const issuedAt = Math.floor(Date.now() / 1000);
      const expiresAt = issuedAt + VERIFICATION_WINDOW_SECONDS;
      const encoded = encodeVerificationChallenge(
        { contestId: problem.contestId, index: problem.index, issuedAt, expiresAt },
        "PWV1"
      );

      const resetKey = crypto.randomBytes(24).toString("base64url");
      await prisma.user.update({
        where: { id: user.id },
        data: { verificationCode: `${encoded}#${hashKey(resetKey)}` },
      });

      const problemCode = `${problem.contestId}${problem.index}`;
      return NextResponse.json({
        success: true,
        canSelfReset: true,
        username: user.username,
        cfHandle: user.cfHandle,
        resetKey,
        problem: {
          contestId: problem.contestId,
          index: problem.index,
          name: problem.name,
          code: problemCode,
          url: buildVerificationProblemUrl(problem.contestId, problem.index),
          submitUrl: buildVerificationSubmitUrl(problem.contestId, problem.index),
        },
        sampleSnippet: SAMPLE_RESET_SNIPPET,
        expiresAt: new Date(expiresAt * 1000).toISOString(),
        windowMinutes: Math.round(VERIFICATION_WINDOW_SECONDS / 60),
      });
    }

    // ========================================================
    // ACTION 2: CONFIRM SUBMISSION & SET NEW PASSWORD
    // ========================================================
    if (action === "confirm") {
      const parsed = confirmSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid password reset request." },
          { status: 400 }
        );
      }

      const { username, resetKey, newPassword } = parsed.data;
      const userLimit = checkRateLimit(
        `forgot-confirm:${username.toLowerCase()}`,
        15,
        15 * 60 * 1000
      );
      if (!userLimit.ok) {
        return NextResponse.json(
          { error: "Too many verification attempts. Please wait a few minutes." },
          { status: 429, headers: { "Retry-After": String(userLimit.retryAfterSeconds) } }
        );
      }

      const user = await prisma.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
        select: {
          id: true,
          username: true,
          cfHandle: true,
          isVerified: true,
          verificationCode: true,
        },
      });

      if (!user || !user.isVerified || !user.cfHandle) {
        return NextResponse.json(
          { error: "No active password reset challenge found for this account." },
          { status: 400 }
        );
      }

      const [stored, keyHash] = (user.verificationCode ?? "").split("#");
      const challenge = decodeVerificationChallenge(stored, "PWV1");
      if (!challenge || keyHash !== hashKey(resetKey)) {
        return NextResponse.json(
          { error: "No active password reset challenge found. Start a new reset request first." },
          { status: 400 }
        );
      }

      const nowSec = Math.floor(Date.now() / 1000);
      if (nowSec > challenge.expiresAt) {
        return NextResponse.json(
          { error: "This reset window has expired. Request a new verification problem." },
          { status: 410 }
        );
      }

      const problemCode = `${challenge.contestId}${challenge.index}`;
      const problemMeta = findVerificationProblem(challenge.contestId, challenge.index);
      const problemLabel = problemMeta ? `${problemCode} (${problemMeta.name})` : problemCode;

      let recentSubmissions;
      try {
        recentSubmissions = await fetchRecentUserStatus(user.cfHandle, 20);
      } catch {
        return NextResponse.json(
          { error: "Could not read recent submissions from Codeforces right now. Try again in a few seconds." },
          { status: 503 }
        );
      }

      const match = matchVerificationSubmission(recentSubmissions, challenge);
      if (match.status === "testing") {
        return NextResponse.json(
          { error: `Your submission on ${problemLabel} is still being judged on Codeforces. Wait a few seconds and try again.` },
          { status: 422 }
        );
      }
      if (match.status === "wrong_verdict") {
        return NextResponse.json(
          {
            error: `Found a submission on ${problemLabel} with verdict "${match.submission.verdict ?? "UNKNOWN"}", but password reset requires a Compilation Error (CE).`,
          },
          { status: 422 }
        );
      }
      if (match.status === "not_found") {
        return NextResponse.json(
          {
            error: `No Compilation Error submission was found for @${user.cfHandle} on ${problemLabel} within the reset window. Submit the snippet on Codeforces and try again.`,
          },
          { status: 422 }
        );
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          verificationCode: null,
        },
      });
      clearRateLimit(`login:user:${user.username.toLowerCase()}`);

      return NextResponse.json({
        success: true,
        message: "Password updated successfully! Sign in with your new password.",
      });
    }

    return NextResponse.json({ error: "Invalid action. Use 'start' or 'confirm'." }, { status: 400 });
  } catch (err) {
    console.error("[FORGOT_PASSWORD_ERROR]", err);
    return NextResponse.json(
      { error: "Something went wrong while resetting your password. Please try again." },
      { status: 500 }
    );
  }
}

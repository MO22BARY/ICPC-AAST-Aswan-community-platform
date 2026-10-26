// src/app/api/handles/verify/route.ts
// Anti-impersonation handle verification:
//   1. `generate` stores a cryptographically random code server-side.
//   2. The user puts that code into their Codeforces profile First Name.
//   3. `confirm` reads the profile back through the Codeforces API and only
//      marks the account verified when the stored code is actually present.
//
// Security rules enforced here:
//   - The expected code ALWAYS comes from the database, never from the request
//     body (a client-supplied code would make verification a formality).
//   - A failed/unreachable Codeforces API call fails the verification instead
//     of silently passing it.
//   - The DB writes must succeed before we report success or award XP.
//   - The +20 XP verification bonus is awarded at most once per account.
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchUserInfo } from "@/lib/codeforces";
import { executeXpTransaction } from "@/lib/xp-engine";
import { syncHandleSubmissions } from "@/lib/syncSubmissions";
import { checkRateLimit } from "@/lib/rate-limit";

// Confirming a handle reads the CF profile back and then syncs that handle's
// solves, so one request can chain several spaced Codeforces calls and a
// multi-write transaction. Give it the same ceiling as the sync cron.
export const maxDuration = 300;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous 0/O/1/I

// Generates a readable-but-random temporary code, e.g. "AAST-K4T9M"
function generateVerificationCode(): string {
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `AAST-${out}`;
}

async function isHandleClaimedByAnotherUser(
  handle: string,
  currentUserId: string,
  tx: Prisma.TransactionClient = prisma
) {
  const claimed = await tx.platformHandle.findFirst({
    where: {
      platform: "CODEFORCES",
      handle: { equals: handle, mode: "insensitive" },
      userId: { not: currentUserId },
    },
    select: { userId: true },
  });
  if (claimed) return true;

  // Older rows may only live on User.cfHandle (verified via this wizard).
  const otherVerified = await tx.user.findFirst({
    where: {
      cfHandle: { equals: handle, mode: "insensitive" },
      isVerified: true,
      NOT: { id: currentUserId },
    },
    select: { id: true },
  });
  return !!otherVerified;
}

class HandleClaimedError extends Error {}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { action, handle } = body;

    if (!handle || typeof handle !== "string") {
      return NextResponse.json(
        { error: "Valid Codeforces handle is required." },
        { status: 400 }
      );
    }

    const cleanHandle = handle.trim();

    // Brute-force guards for the verification endpoints (per account).
    const actionName = action === "generate" || action === "confirm" ? action : "other";
    const verifyLimit = checkRateLimit(
      `verify-${actionName}:${session.user.id}`,
      actionName === "generate" ? 10 : 30,
      60 * 60 * 1000
    );
    if (!verifyLimit.ok) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(verifyLimit.retryAfterSeconds) } }
      );
    }

    // ========================================================
    // ACTION 1: GENERATE TEMPORARY VERIFICATION CODE
    // ========================================================
    if (action === "generate") {
      if (await isHandleClaimedByAnotherUser(cleanHandle, session.user.id)) {
        return NextResponse.json(
          { error: `The handle "${cleanHandle}" is already linked and verified by another user.` },
          { status: 409 }
        );
      }

      const code = generateVerificationCode();

      // Persist BEFORE returning it — a code we never stored can never be confirmed.
      try {
        await prisma.user.update({
          where: { id: session.user.id },
          data: {
            verificationCode: code,
            verificationHandle: cleanHandle,
          },
        });
      } catch (err) {
        console.error("[VERIFY_GENERATE_ERROR]", err);
        return NextResponse.json(
          { error: "Could not save your verification code. Please try again." },
          { status: 500 }
        );
      }

      revalidatePath("/", "layout");
      revalidatePath("/settings");
      revalidatePath("/trainee");
      revalidatePath("/admin");
      revalidatePath("/scoreboard");
      return NextResponse.json({
        success: true,
        code,
        handle: cleanHandle,
        instructions: `Go to Codeforces Settings → Social → enter "${code}" in your First Name field and click Save Changes. Then click "Verify Now" below.`,
      });
    }

    // ========================================================
    // ACTION 2: CONFIRM & VERIFY VIA CODEFORCES API
    // ========================================================
    if (action === "confirm") {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          verificationCode: true,
          verificationHandle: true,
          cfHandle: true,
          isVerified: true,
        },
      });

      // The expected code must come from OUR database. Request-supplied codes
      // are deliberately ignored — otherwise anyone could confirm by simply
      // echoing back a value they invented.
      const expectedCode = user?.verificationCode ?? null;
      if (!expectedCode) {
        return NextResponse.json(
          { error: "No active verification code found. Please generate a code first." },
          { status: 400 }
        );
      }

      const expectedHandle = user?.verificationHandle;
      if (!expectedHandle || expectedHandle.toLowerCase() !== cleanHandle.toLowerCase()) {
        return NextResponse.json(
          { error: "This token belongs to a different Codeforces handle. Generate a new token for this handle." },
          { status: 409 }
        );
      }

      // Fetch the Codeforces profile. Verification REQUIRES a live response:
      // if we cannot read the profile, we cannot prove ownership.
      let cfUser;
      try {
        [cfUser] = await fetchUserInfo([cleanHandle]);
      } catch {
        cfUser = undefined;
      }
      if (!cfUser) {
        return NextResponse.json(
          {
            error:
              "Could not fetch this handle from the Codeforces API right now. Please try again in a few seconds.",
          },
          { status: 503 }
        );
      }

      const targetCode = expectedCode.trim().toLowerCase();
      const userFirstName = (cfUser.firstName ?? "").trim().toLowerCase();

      // Exact match, or inclusion (supports First Names like "Ahmed AAST-K4T9M").
      if (!userFirstName || !userFirstName.includes(targetCode)) {
        return NextResponse.json(
          {
            success: false,
            error: `First Name on Codeforces ("${cfUser.firstName || "Empty"}") does not match "${expectedCode}". Please save your changes on Codeforces and try again in 5 seconds.`,
          },
          { status: 422 }
        );
      }

      const avatar =
        cfUser.avatar ||
        cfUser.titlePhoto ||
        `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanHandle}`;
      // An unrated account has no rating/rank on Codeforces — stay null so the
      // UI falls back to "Unrated" instead of inventing a tier.
      const rating = cfUser.rating ?? null;
      const rank = cfUser.rank ?? null;

      // Persist the verification. Failures here must surface — never report
      // success for a write that did not happen. The ownership-claim check
      // runs INSIDE the transaction so two concurrent confirms of the same
      // handle cannot both pass a pre-check (TOCTOU).
      let platformHandle: { id: string; userId: string; handle: string };
      try {
        platformHandle = await prisma.$transaction(async (tx) => {
          if (await isHandleClaimedByAnotherUser(cleanHandle, session.user.id, tx)) {
            throw new HandleClaimedError();
          }

          await tx.user.update({
            where: { id: session.user.id },
            data: {
              cfHandle: cleanHandle,
              cfAvatar: avatar,
              cfRating: rating,
              cfRank: rank,
              isVerified: true,
              verificationCode: null,
              verificationHandle: null,
            },
          });

          return tx.platformHandle.upsert({
            where: { userId_platform: { userId: session.user.id, platform: "CODEFORCES" } },
            update: {
              handle: cleanHandle,
              currentRating: rating,
              maxRating: cfUser.maxRating ?? rating,
              lastSyncedAt: new Date(),
            },
            create: {
              userId: session.user.id,
              platform: "CODEFORCES",
              handle: cleanHandle,
              currentRating: rating,
              maxRating: cfUser.maxRating ?? rating,
              lastSyncedAt: new Date(),
            },
          });
        });
      } catch (err) {
        if (err instanceof HandleClaimedError) {
          return NextResponse.json(
            { error: "This Codeforces handle is already linked to another account." },
            { status: 409 }
          );
        }
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
          return NextResponse.json(
            { error: "This Codeforces handle is already linked to another account." },
            { status: 409 }
          );
        }
        console.error("[VERIFY_CONFIRM_ERROR]", err);
        return NextResponse.json(
          { error: "Could not save your verified handle. Please try again." },
          { status: 500 }
        );
      }

      let syncedNewSubmissions = 0;
      let syncError: string | null = null;
      try {
        const result = await syncHandleSubmissions({
          id: platformHandle.id,
          userId: session.user.id,
          handle: cleanHandle,
        });
        syncedNewSubmissions = result.newSubmissions;
      } catch (syncErr) {
        // Verification is already durable. Surface the sync failure in the
        // response so the user can retry from the dashboard without
        // repeating the ownership verification flow.
        console.error("[VERIFY_SYNC_ERROR]", syncErr);
        syncError = "The handle is verified, but Codeforces submissions could not be synced yet. Use Sync solves now to retry.";
      }

      // +20 XP for verification — once per account, ever, so neither
      // re-running the wizard nor an unlink/verify cycle can farm points.
      let xpAwarded = 0;
      if (!user?.isVerified) {
        const existingBonus = await prisma.xpTransaction.findFirst({
          where: { userId: session.user.id, type: "HANDLE_VERIFIED", amount: { gt: 0 } },
          select: { id: true },
        });
        if (!existingBonus) {
          try {
            await executeXpTransaction({
              userId: session.user.id,
              amount: 20,
              type: "HANDLE_VERIFIED",
              reason: `Codeforces Handle Verified: @${cleanHandle} (+20 XP)`,
            });
            xpAwarded = 20;
          } catch (xpErr) {
            // The handle IS verified at this point; a failed bonus write should
            // not turn the whole verification into an error.
            console.error("[VERIFY_XP_ERROR]", xpErr);
          }
        }
      }

      return NextResponse.json({
        success: true,
        verified: true,
        xpAwarded,
        syncedNewSubmissions,
        syncError,
        message: `Account verified successfully! Codeforces handle @${cleanHandle} is now securely linked to your profile.${
          xpAwarded ? ` +${xpAwarded} XP awarded!` : ""
        }`,
        profile: {
          handle: cleanHandle,
          avatar,
          rating,
          rank,
        },
      });
    }

    return NextResponse.json({ error: "Invalid action. Use 'generate' or 'confirm'." }, { status: 400 });
  } catch (error: any) {
    console.error("Handle verification error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error during verification." },
      { status: 500 }
    );
  }
}

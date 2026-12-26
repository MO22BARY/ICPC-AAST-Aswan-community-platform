// src/app/api/handles/verify/route.ts
// Anti-impersonation handle verification (submission-based):
//   1. `generate` picks a random classic Codeforces problem + 5-minute window
//      and stores the signed challenge server-side in `User.verificationCode`.
//   2. The user submits intentionally invalid code to that exact problem on
//      Codeforces to trigger a `COMPILATION_ERROR`.
//   3. `confirm` reads the handle's recent submissions via the official
//      Codeforces `user.status` API and only marks the account verified when
//      a matching `COMPILATION_ERROR` submission exists within the window.
//
// Security rules enforced here:
//   - The assigned problem and time window ALWAYS come from the database, never
//     from the request body.
//   - A failed/unreachable Codeforces API call fails verification instead of
//     silently passing it.
//   - The DB writes must succeed before we report success or award XP.
//   - The +20 XP verification bonus is awarded at most once per account.
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  CF_REQUEST_SPACING_MS,
  CodeforcesApiError,
  fetchRecentUserStatus,
  fetchUserInfo,
} from "@/lib/codeforces";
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
import { awardHandleVerifiedOnce } from "@/lib/xp-engine";
import { syncHandleSubmissions } from "@/lib/syncSubmissions";
import { checkRateLimit } from "@/lib/rate-limit";

// Confirming a handle checks recent CF submissions, fetches user.info, and then
// syncs that handle's solves, so one request can chain several spaced Codeforces
// calls and a multi-write transaction. Give it the same ceiling as the sync cron.
export const maxDuration = 300;

const SAMPLE_CE_SNIPPET = `// ICPC AAST Aswan — handle ownership verification
// Submit this snippet to trigger an intentional Compilation Error (CE).
AAST_ASWAN_VERIFY_COMPILE_ERROR;`;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
      // A handle somebody typed in without proving it does not keep its owner out.
      user: { isVerified: true },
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

    const body = await req.json().catch(() => null);
    const { action, handle } = (body ?? {}) as { action?: unknown; handle?: unknown };

    if (!handle || typeof handle !== "string" || !handle.trim()) {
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
    // ACTION 1: ASSIGN A RANDOM PROBLEM + 5-MINUTE WINDOW
    // ========================================================
    if (action === "generate") {
      if (await isHandleClaimedByAnotherUser(cleanHandle, session.user.id)) {
        return NextResponse.json(
          { error: `The handle "${cleanHandle}" is already linked and verified by another user.` },
          { status: 409 }
        );
      }

      // Confirm the handle exists on Codeforces before asking the trainee to submit.
      let cfUser;
      try {
        [cfUser] = await fetchUserInfo([cleanHandle]);
      } catch (err) {
        const message = err instanceof CodeforcesApiError ? err.message : "";
        if (/not found/i.test(message)) {
          return NextResponse.json(
            { error: `Codeforces handle "${cleanHandle}" was not found. Check the spelling and try again.` },
            { status: 404 }
          );
        }
        return NextResponse.json(
          { error: "Could not reach Codeforces right now. Please try again in a few seconds." },
          { status: 503 }
        );
      }
      if (!cfUser) {
        return NextResponse.json(
          { error: `Codeforces handle "${cleanHandle}" was not found.` },
          { status: 404 }
        );
      }

      const canonicalHandle = cfUser.handle || cleanHandle;
      const problem = pickVerificationProblem();
      const issuedAt = Math.floor(Date.now() / 1000);
      const expiresAt = issuedAt + VERIFICATION_WINDOW_SECONDS;
      const encodedChallenge = encodeVerificationChallenge({
        contestId: problem.contestId,
        index: problem.index,
        issuedAt,
        expiresAt,
      });

      // Persist BEFORE returning it — a challenge we never stored can never be confirmed.
      try {
        await prisma.user.update({
          where: { id: session.user.id },
          data: {
            verificationCode: encodedChallenge,
            verificationHandle: canonicalHandle,
          },
        });
      } catch (err) {
        console.error("[VERIFY_GENERATE_ERROR]", err);
        return NextResponse.json(
          { error: "Could not save your verification challenge. Please try again." },
          { status: 500 }
        );
      }

      const problemCode = `${problem.contestId}${problem.index}`;
      const problemUrl = buildVerificationProblemUrl(problem.contestId, problem.index);
      const submitUrl = buildVerificationSubmitUrl(problem.contestId, problem.index);

      return NextResponse.json({
        success: true,
        handle: canonicalHandle,
        problem: {
          contestId: problem.contestId,
          index: problem.index,
          name: problem.name,
          code: problemCode,
          url: problemUrl,
          submitUrl,
        },
        requiredVerdict: "COMPILATION_ERROR",
        sampleSnippet: SAMPLE_CE_SNIPPET,
        expiresAt: new Date(expiresAt * 1000).toISOString(),
        windowMinutes: Math.round(VERIFICATION_WINDOW_SECONDS / 60),
      });
    }

    // ========================================================
    // ACTION 2: CONFIRM SUBMISSION VIA CODEFORCES `user.status`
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

      const challenge = decodeVerificationChallenge(user?.verificationCode);
      if (!challenge) {
        return NextResponse.json(
          { error: "No active verification challenge found. Please start a new challenge first." },
          { status: 400 }
        );
      }

      const expectedHandle = user?.verificationHandle;
      if (!expectedHandle || expectedHandle.toLowerCase() !== cleanHandle.toLowerCase()) {
        return NextResponse.json(
          { error: "This challenge belongs to a different Codeforces handle. Start a new challenge for this handle." },
          { status: 409 }
        );
      }

      const nowSec = Math.floor(Date.now() / 1000);
      if (nowSec > challenge.expiresAt) {
        return NextResponse.json(
          { error: "This verification window has expired. Click Start Verification to get a new problem." },
          { status: 410 }
        );
      }

      const problemCode = `${challenge.contestId}${challenge.index}`;
      const problemMeta = findVerificationProblem(challenge.contestId, challenge.index);
      const problemLabel = problemMeta ? `${problemCode} (${problemMeta.name})` : problemCode;

      // Read the handle's most recent submissions directly from Codeforces.
      let recentSubmissions;
      try {
        recentSubmissions = await fetchRecentUserStatus(expectedHandle, 20);
      } catch {
        return NextResponse.json(
          {
            error:
              "Could not read recent submissions from the Codeforces API right now. Please try again in a few seconds.",
          },
          { status: 503 }
        );
      }

      const match = matchVerificationSubmission(recentSubmissions, challenge);
      if (match.status === "testing") {
        return NextResponse.json(
          {
            success: false,
            error: `Your submission on ${problemLabel} is still being judged on Codeforces. Wait a few seconds and click Verify again.`,
          },
          { status: 422 }
        );
      }
      if (match.status === "wrong_verdict") {
        return NextResponse.json(
          {
            success: false,
            error: `Found a submission on ${problemLabel} with verdict "${match.submission.verdict ?? "UNKNOWN"}", but verification requires a Compilation Error (CE). Submit the invalid snippet to trigger a Compilation Error.`,
          },
          { status: 422 }
        );
      }
      if (match.status === "not_found") {
        return NextResponse.json(
          {
            success: false,
            error: `No Compilation Error submission was found for @${expectedHandle} on ${problemLabel} within the challenge window. Submit the snippet on Codeforces, wait a few seconds, and try again.`,
          },
          { status: 422 }
        );
      }

      // Respect Codeforces' 1 req/s courtesy limit before fetching user.info.
      await sleep(CF_REQUEST_SPACING_MS);

      let cfUser;
      try {
        [cfUser] = await fetchUserInfo([expectedHandle]);
      } catch {
        cfUser = undefined;
      }
      if (!cfUser) {
        return NextResponse.json(
          {
            error:
              "Submission verified, but Codeforces profile info could not be fetched right now. Please click Verify again in a few seconds.",
          },
          { status: 503 }
        );
      }

      const canonicalHandle = cfUser.handle || expectedHandle;
      const avatar =
        cfUser.avatar ||
        cfUser.titlePhoto ||
        `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(canonicalHandle)}`;
      // An unrated account has no rating/rank on Codeforces — stay null so the
      // UI falls back to "Unrated" instead of inventing a tier.
      const rating = cfUser.rating ?? null;
      const rank = cfUser.rank ?? null;

      // Persist the verification. The ownership-claim check runs INSIDE the
      // transaction so two concurrent confirms of the same handle cannot both
      // pass a pre-check (TOCTOU). `lastSyncedAt` is left untouched here so
      // `syncHandleSubmissions` stamps it only after a real sync succeeds.
      let platformHandle: { id: string; userId: string; handle: string };
      try {
        platformHandle = await prisma.$transaction(async (tx) => {
          if (await isHandleClaimedByAnotherUser(canonicalHandle, session.user.id, tx)) {
            throw new HandleClaimedError();
          }
          // Whoever had typed this handle in without proving it loses it to its owner.
          await tx.platformHandle.deleteMany({
            where: {
              platform: "CODEFORCES",
              handle: { equals: canonicalHandle, mode: "insensitive" },
              userId: { not: session.user.id },
            },
          });
          await tx.user.updateMany({
            where: {
              cfHandle: { equals: canonicalHandle, mode: "insensitive" },
              id: { not: session.user.id },
            },
            data: { cfHandle: null, cfAvatar: null, cfRating: null, cfRank: null },
          });

          await tx.user.update({
            where: { id: session.user.id },
            data: {
              cfHandle: canonicalHandle,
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
              handle: canonicalHandle,
              currentRating: rating,
              maxRating: cfUser.maxRating ?? rating,
            },
            create: {
              userId: session.user.id,
              platform: "CODEFORCES",
              handle: canonicalHandle,
              currentRating: rating,
              maxRating: cfUser.maxRating ?? rating,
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
        await sleep(CF_REQUEST_SPACING_MS);
        const result = await syncHandleSubmissions({
          id: platformHandle.id,
          userId: session.user.id,
          handle: canonicalHandle,
        });
        syncedNewSubmissions = result.newSubmissions;
      } catch (syncErr) {
        console.error("[VERIFY_SYNC_ERROR]", syncErr);
        syncError =
          "The handle is verified, but Codeforces submissions could not be synced yet. Use Sync solved problems to retry.";
      }

      // +20 XP for verification — once per account, ever, inside a Serializable
      // transaction so neither concurrent confirms nor unlink/verify cycles farm XP.
      let xpAwarded = 0;
      if (!user?.isVerified) {
        try {
          const bonus = await awardHandleVerifiedOnce(session.user.id, canonicalHandle);
          if (!bonus.alreadyAwarded) xpAwarded = 20;
        } catch (xpErr) {
          console.error("[VERIFY_XP_ERROR]", xpErr);
        }
      }

      revalidatePath("/", "layout");
      revalidatePath("/settings");
      revalidatePath("/trainee");
      revalidatePath("/admin");
      refreshStandings();

      return NextResponse.json({
        success: true,
        verified: true,
        xpAwarded,
        syncedNewSubmissions,
        syncError,
        submissionId: match.submission.id,
        message: `Account verified successfully! Codeforces handle @${canonicalHandle} is now securely linked to your profile.${
          xpAwarded ? ` +${xpAwarded} XP awarded!` : ""
        }`,
        profile: {
          handle: canonicalHandle,
          avatar,
          rating,
          rank,
        },
      });
    }

    return NextResponse.json({ error: "Invalid action. Use 'generate' or 'confirm'." }, { status: 400 });
  } catch (error: unknown) {
    console.error("Handle verification error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error during verification." },
      { status: 500 }
    );
  }
}

// src/lib/cf-profile.ts
// The Codeforces account behind a member: who owns a handle, and our copy of its profile.
import { Prisma } from "@prisma/client";
import type { CFUserInfo } from "@/lib/codeforces";
import { prisma } from "@/lib/prisma";

/** Whether somebody else has proven that this handle is theirs. */
export async function isHandleClaimedByAnotherUser(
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

  // Older rows may only live on User.cfHandle (verified via the wizard).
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

/** Whoever had typed this handle in without proving it loses it to its owner. */
export async function releaseHandleTo(tx: Prisma.TransactionClient, handle: string, ownerId: string) {
  await tx.platformHandle.deleteMany({
    where: { platform: "CODEFORCES", handle: { equals: handle, mode: "insensitive" }, userId: { not: ownerId } },
  });
  await tx.user.updateMany({
    where: { cfHandle: { equals: handle, mode: "insensitive" }, id: { not: ownerId } },
    data: { cfHandle: null, cfAvatar: null, cfRating: null, cfRank: null },
  });
}

/**
 * Stores the rating, rank and photo of a verified member and, after they renamed themselves
 * on Codeforces, the new name. Answers with the name now on file.
 */
export async function saveCfProfile(
  link: { id: string; userId: string; handle: string },
  info: CFUserInfo
): Promise<string> {
  const write = async (db: Prisma.TransactionClient, handle: string) => {
    await db.platformHandle.update({
      where: { id: link.id },
      data: { handle, currentRating: info.rating ?? null, maxRating: info.maxRating ?? null },
    });
    await db.user.update({
      where: { id: link.userId },
      data: {
        cfHandle: handle,
        cfRating: info.rating ?? null,
        cfRank: info.rank ?? null,
        ...(info.avatar || info.titlePhoto ? { cfAvatar: info.avatar || info.titlePhoto } : {}),
      },
    });
    return handle;
  };
  if (info.handle === link.handle) return write(prisma, link.handle);
  return prisma.$transaction(async (tx) => {
    if (await isHandleClaimedByAnotherUser(info.handle, link.userId, tx)) return write(tx, link.handle);
    await releaseHandleTo(tx, info.handle, link.userId);
    return write(tx, info.handle);
  });
}

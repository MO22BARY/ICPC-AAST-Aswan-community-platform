// src/lib/duel-store.ts
import { Prisma } from "@prisma/client";

/**
 * Holds these players' rows until the transaction ends, so two requests that would each
 * put the same person in a duel are handled one after the other. Always in id order:
 * two duels between the same pair cannot lock each other out.
 */
export async function holdPlayers(tx: Prisma.TransactionClient, ids: string[]) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR NO KEY UPDATE`;
}

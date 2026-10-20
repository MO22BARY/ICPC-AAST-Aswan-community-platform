// src/lib/prisma.ts
// The single PrismaClient for the real Postgres database.
//
// There is deliberately no in-memory fallback: a silent fallback authenticates
// users against seeded demo rows, reports fake writes as success, and returns
// empty arrays for models it never implemented — masking outages and constraint
// violations instead of surfacing them.

import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prismaClient: PrismaClient | undefined;
};

if (!process.env.DATABASE_URL) {
  throw new Error(
    "[prisma] DATABASE_URL is not set. Copy .env.example to .env and point DATABASE_URL at your Postgres database."
  );
}

export const prisma: PrismaClient =
  globalForPrisma.prismaClient ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

// One client across hot reloads, so dev does not exhaust the connection pool.
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaClient = prisma;
}

// src/lib/prisma.ts
// The single PrismaClient for the real Postgres database.
//
// There is deliberately no in-memory fallback: a silent fallback authenticates
// users against seeded demo rows, reports fake writes as success, and returns
// empty arrays for models it never implemented — masking outages and constraint
// violations instead of surfacing them.

import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prismaClient: PrismaClient | undefined;
};

if (!process.env.DATABASE_URL) {
  throw new Error(
    "[prisma] DATABASE_URL is not set. Copy .env.example to .env and point DATABASE_URL at your Postgres database."
  );
}

/**
 * Neon sleeps after five quiet minutes and hangs up on everybody, but a warm server
 * keeps the dead connections in its pool and the first visitor gets an error that a
 * refresh cures. So an idle connection is dropped long before that, and a new one is
 * given the time a sleeping database needs to wake up.
 */
function connectionUrl(raw: string): string {
  const url = new URL(raw);
  const defaults = { max_idle_connection_lifetime: "60", connect_timeout: "15" };
  for (const [key, value] of Object.entries(defaults)) {
    if (!url.searchParams.has(key)) url.searchParams.set(key, value);
  }
  return url.toString();
}

const READS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);

/** The server hung up. The pool can hold several dead connections, each failing at once. */
const HUNG_UP = "P1017";
const HUNG_UP_RETRIES = 20;
/** The server is not answering yet: can't reach it, or timed out reaching it. */
const NOT_ANSWERING = new Set(["P1001", "P1002"]);
const NOT_ANSWERING_RETRIES = 2;

function errorCode(err: unknown): string | undefined {
  if (err instanceof Prisma.PrismaClientKnownRequestError) return err.code;
  if (err instanceof Prisma.PrismaClientInitializationError) return err.errorCode;
  return undefined;
}

function createClient(): PrismaClient {
  const client = new PrismaClient({
    datasourceUrl: connectionUrl(process.env.DATABASE_URL!),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
  // A read that lost its connection is simply asked again. A write is not: nobody can
  // tell whether the server had already done it.
  return client.$extends({
    query: {
      async $allOperations({ operation, args, query }) {
        let hungUp = 0;
        let notAnswering = 0;
        for (;;) {
          try {
            return await query(args);
          } catch (err) {
            if (!READS.has(operation)) throw err;
            const code = errorCode(err);
            if (code === HUNG_UP && hungUp++ < HUNG_UP_RETRIES) continue;
            if (code && NOT_ANSWERING.has(code) && notAnswering++ < NOT_ANSWERING_RETRIES) {
              await new Promise((resolve) => setTimeout(resolve, 400 * notAnswering));
              continue;
            }
            throw err;
          }
        }
      },
    },
  }) as unknown as PrismaClient;
}

export const prisma: PrismaClient = globalForPrisma.prismaClient ?? createClient();

/**
 * The same name whatever its capitals. Prisma compares with ILIKE, where `_` stands for any
 * letter: unescaped, "omar_ali" would also find "omarXali", and so would a guess like "adm_n".
 */
export const sameText = (value: string) => ({
  equals: value.replace(/[\\%_]/g, "\\$&"),
  mode: "insensitive" as const,
});

// One client across hot reloads, so dev does not exhaust the connection pool.
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaClient = prisma;
}

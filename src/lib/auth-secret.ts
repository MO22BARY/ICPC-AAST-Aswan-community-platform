// src/lib/auth-secret.ts
// Single source of truth for the NextAuth JWT signing key.
//
// It MUST be identical in `authOptions` (server components / API routes) and in
// `src/middleware.ts` (edge route guard) — otherwise cookies signed by one side
// are rejected by the other and every protected route bounces to the error page.
//
// Kept in its own module so the edge middleware can import it WITHOUT pulling
// in Prisma or bcryptjs.

function resolveSecret(): string {
  const fromEnv = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (fromEnv) return fromEnv;

  if (process.env.NODE_ENV === "production") {
    // Never fall back to a committed constant in production: the key is
    // public in the repo, so any deployment without the env var would let
    // anyone forge admin JWTs.
    throw new Error(
      "NEXTAUTH_SECRET (or AUTH_SECRET) must be set in production. Refusing to use the insecure development fallback."
    );
  }
  return "icpc-aast-aswan-super-secret-key-3000";
}

export const NEXTAUTH_SECRET = resolveSecret();

if (!process.env.NEXTAUTH_SECRET) {
  process.env.NEXTAUTH_SECRET = NEXTAUTH_SECRET;
}
if (!process.env.AUTH_SECRET) {
  process.env.AUTH_SECRET = NEXTAUTH_SECRET;
}
if (!process.env.NEXTAUTH_URL && process.env.NODE_ENV !== "production") {
  process.env.NEXTAUTH_URL = "http://localhost:3000";
}

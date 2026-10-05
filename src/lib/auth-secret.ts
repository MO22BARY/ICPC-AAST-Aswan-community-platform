// src/lib/auth-secret.ts
// Single source of truth for the NextAuth JWT signing key.
//
// It MUST be identical in `authOptions` (server components / API routes) and in
// `src/middleware.ts` (edge route guard) — otherwise cookies signed by one side
// are rejected by the other and every protected route bounces to the error page.
//
// Kept in its own module so the edge middleware can import it WITHOUT pulling
// in Prisma or bcryptjs.

const FALLBACK_SECRET = "icpc-aast-aswan-super-secret-key-3000";

if (!process.env.NEXTAUTH_SECRET) {
  process.env.NEXTAUTH_SECRET = FALLBACK_SECRET;
}
if (!process.env.AUTH_SECRET) {
  process.env.AUTH_SECRET = FALLBACK_SECRET;
}
if (!process.env.NEXTAUTH_URL) {
  process.env.NEXTAUTH_URL = "http://localhost:3000";
}

export const NEXTAUTH_SECRET =
  process.env.NEXTAUTH_SECRET ||
  process.env.AUTH_SECRET ||
  FALLBACK_SECRET;

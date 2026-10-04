// src/lib/auth-secret.ts
// Single source of truth for the NextAuth JWT signing key.
//
// It MUST be identical in `authOptions` (server components / API routes) and in
// `src/middleware.ts` (edge route guard) — otherwise cookies signed by one side
// are rejected by the other and every protected route bounces to the error page.
//
// Kept in its own module so the edge middleware can import it WITHOUT pulling
// in Prisma or bcryptjs.
export const NEXTAUTH_SECRET =
  process.env.NEXTAUTH_SECRET ||
  process.env.AUTH_SECRET ||
  // Development fallback — configured environments (Vercel/Freebuff) set
  // NEXTAUTH_SECRET and never hit this branch.
  "icpc-aast-aswan-super-secret-key-3000";

// src/middleware.ts
// Route-level RBAC guard. Runs on the Edge before any (dashboard) page renders.
// Keeps role checks OUT of individual pages — single source of truth.

import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { NEXTAUTH_SECRET } from "@/lib/auth-secret";

const ROLE_PREFIXES: Record<string, string[]> = {
  "/admin": ["ADMIN"],
  // Operations staff take attendance but get no other admin surface.
  "/admin/attendance": ["ADMIN", "OPERATION"],
  "/trainee": ["ADMIN", "TRAINEE"], // any authenticated role can view trainee-facing pages
  "/settings": ["ADMIN", "TRAINEE", "OPERATION"], // account settings — every authenticated role
};

const ROLE_HOME: Record<string, string> = {
  ADMIN: "/admin",
  OPERATION: "/admin/attendance",
};

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const token = req.nextauth.token;

    // Longest prefix wins, so /admin/attendance is not swallowed by /admin.
    const matchedPrefix = Object.keys(ROLE_PREFIXES)
      .filter((prefix) => pathname.startsWith(prefix))
      .sort((a, b) => b.length - a.length)[0];

    if (matchedPrefix && token) {
      const allowedRoles = ROLE_PREFIXES[matchedPrefix];
      if (!allowedRoles.includes(token.role as string)) {
        // Authenticated but wrong role -> bounce to their own dashboard instead of a blank 403
        const fallback = ROLE_HOME[token.role as string] ?? "/trainee";
        return NextResponse.redirect(new URL(fallback, req.url));
      }
    }

    return NextResponse.next();
  },
  {
    pages: {
      signIn: "/login",
    },
    // Same key as authOptions.secret — without this, withAuth falls back to the
    // NEXTAUTH_SECRET env var only and rejects valid sessions (redirecting to
    // /api/auth/error?error=Configuration) whenever the env var is absent.
    secret: NEXTAUTH_SECRET,
  }
);

export const config = {
  matcher: ["/admin/:path*", "/trainee/:path*", "/settings/:path*"],
};

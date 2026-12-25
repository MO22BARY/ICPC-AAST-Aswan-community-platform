// src/middleware.ts
// Route-level RBAC guard. Runs on the Edge before any (dashboard) page renders.
// Keeps role checks OUT of individual pages — single source of truth.

import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { NEXTAUTH_SECRET } from "@/lib/auth-secret";
import { ALL_ROLES, roleHome, STAFF_ROLES, STAFF_TOOLS } from "@/lib/roles";

const ROLE_PREFIXES: Record<string, string[]> = {
  // Every staff role opens community settings; the page paints only his own tabs.
  "/admin": STAFF_ROLES,
  // Operations staff take attendance but get no other admin surface.
  "/admin/attendance": STAFF_TOOLS.attendance.roles,
  // Every account has a my-dashboard; the pages themselves decide what a
  // staff member who trains in no group is allowed to open.
  "/trainee": ALL_ROLES,
  "/duels": ALL_ROLES,
  "/champions-league": ALL_ROLES,
  "/settings": ALL_ROLES, // account settings — every authenticated role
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
        // Authenticated but wrong role -> bounce to his own home instead of a blank 403
        return NextResponse.redirect(new URL(roleHome(token.role as string), req.url));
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
  matcher: ["/admin/:path*", "/trainee/:path*", "/duels/:path*", "/champions-league/:path*", "/settings/:path*"],
};

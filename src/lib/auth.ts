// src/lib/auth.ts
// Central NextAuth configuration — Credentials provider backed by Prisma,
// JWT session strategy (stateless, works well on Vercel's edge/serverless split).

import { type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { NEXTAUTH_SECRET } from "@/lib/auth-secret";
import { checkRateLimit } from "@/lib/rate-limit";

/**
 * A JWT keeps the role it was minted with, so a demotion stayed invisible until the
 * account signed in again. The `jwt` callback runs on every session read, so it can
 * answer from the row instead — but the refreshed token is not always written back to
 * the cookie (server components and API routes get a no-op `setHeader`), so the answer
 * is kept here: one lookup per account per instance per window, replayed to every read
 * until it turns over, which costs no query per request and never re-persists a role
 * the database no longer grants.
 */
const ROLE_RECHECK_MS = 60_000;

interface RoleSnapshot {
  at: number;
  username: string | null;
  role: Role;
  squadId: string | null;
  titleColor: string | null;
}

const roleSnapshots = new Map<string, RoleSnapshot>();

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) return null;
        // Brute-force guard: 10 attempts per username per 15 minutes.
        const limit = checkRateLimit(
          `login:${credentials.username.trim().toLowerCase()}`,
          10,
          15 * 60 * 1000
        );
        if (!limit.ok) return null;
        const user = await prisma.user.findUnique({
          where: { username: credentials.username.trim() },
        });
        if (!user || !user.passwordHash) return null;

        const isValid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!isValid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          username: user.username,
          role: user.role,
          squadId: user.squadId,
          titleColor: user.titleColor,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // On sign-in, `user` is populated by authorize(); persist it into the token.
      if (user) {
        const snapshot: RoleSnapshot = {
          at: Date.now(),
          username: user.username ?? null,
          role: (user as { role: Role }).role,
          squadId: (user as { squadId: string | null }).squadId,
          titleColor: (user as { titleColor?: string | null }).titleColor ?? null,
        };
        token.id = user.id;
        token.username = snapshot.username;
        token.role = snapshot.role;
        token.squadId = snapshot.squadId;
        token.titleColor = snapshot.titleColor;
        roleSnapshots.set(String(user.id), snapshot);
        return token;
      }

      const id = token.id;
      if (!id) return token;

      let snapshot = roleSnapshots.get(id);
      if (!snapshot || Date.now() - snapshot.at >= ROLE_RECHECK_MS) {
        try {
          const viewer = await prisma.user.findUnique({
            where: { id },
            select: { username: true, role: true, squadId: true, titleColor: true },
          });
          // A row that is gone leaves no powers behind: the token falls back to the
          // plain trainee, which every staff guard then rejects.
          snapshot = {
            at: Date.now(),
            username: viewer?.username ?? null,
            role: viewer?.role ?? Role.TRAINEE,
            squadId: viewer?.squadId ?? null,
            titleColor: viewer?.titleColor ?? null,
          };
          roleSnapshots.set(id, snapshot);
        } catch {
          // A pooler blip must not strip an active staff member mid-request, so the
          // last answer stands and the clock restarts instead of hammering the database.
          if (snapshot) snapshot = { ...snapshot, at: Date.now() };
        }
      }

      if (snapshot) {
        token.username = snapshot.username;
        token.role = snapshot.role;
        token.squadId = snapshot.squadId;
        token.titleColor = snapshot.titleColor;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      session.user.username = token.username ?? null;
      session.user.role = token.role;
      session.user.squadId = token.squadId;
      session.user.titleColor = token.titleColor ?? null;
      return session;
    },
  },
  secret: NEXTAUTH_SECRET,
};

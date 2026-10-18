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
          role: user.role,
          squadId: user.squadId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // On sign-in, `user` is populated by authorize(); persist it into the token.
      if (user) {
        token.id = user.id;
        token.role = (user as { role: Role }).role;
        token.squadId = (user as { squadId: string | null }).squadId;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      session.user.squadId = token.squadId;
      return session;
    },
  },
  secret: NEXTAUTH_SECRET,
};

/** Role hierarchy helper — ADMIN implicitly satisfies TRAINEE-gated checks where relevant */
export function hasRole(userRole: Role, allowed: Role[]): boolean {
  if (userRole === Role.ADMIN) return true;
  return allowed.includes(userRole);
}

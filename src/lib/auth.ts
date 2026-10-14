// src/lib/auth.ts
// Central NextAuth configuration — Credentials provider backed by Prisma,
// JWT session strategy (stateless, works well on Vercel's edge/serverless split).

import { type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { NEXTAUTH_SECRET } from "@/lib/auth-secret";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      id: "magic-link",
      name: "Magic Link",
      credentials: { token: { label: "Token", type: "text" } },
      async authorize(credentials) {
        const token = credentials?.token;
        if (!token) return null;
        const record = await prisma.verificationToken.findFirst({
          where: {
            token,
            identifier: { startsWith: "magic:" },
            expires: { gt: new Date() },
          },
        });
        if (!record) return null;
        const email = record.identifier.slice("magic:".length);
        const user = await prisma.$transaction(async (tx) => {
          const current = await tx.user.update({
            where: { email },
            data: { emailVerified: true },
          });
          await tx.verificationToken.delete({ where: { token } });
          return current;
        });
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          squadId: user.squadId,
        };
      },
    }),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const rawQuery = credentials.email.trim();
        const identifier = rawQuery.toLowerCase();

        let user: any = null;

        // 1. Direct email lookup
        user = await prisma.user.findUnique({
          where: { email: identifier },
        });

        // 2. Lookup by username prefix (e.g. "admin" for admin@icpc-aast.com) or direct cfHandle
        if (!user && !identifier.includes("@")) {
          user = await prisma.user.findFirst({
            where: {
              OR: [
                { email: { startsWith: `${identifier}@`, mode: "insensitive" } },
                { cfHandle: { equals: rawQuery, mode: "insensitive" } },
              ],
            },
          });
        }

        // 3. Platform handle lookup (e.g. Codeforces handle "tourist", "mona_cp")
        if (!user) {
          const ph = await prisma.platformHandle.findFirst({
            where: { handle: { equals: rawQuery, mode: "insensitive" } },
          });
          if (ph?.userId) {
            user = await prisma.user.findUnique({ where: { id: ph.userId } });
          }
        }

        if (!user || !user.passwordHash) return null;
        if (!user.emailVerified) return null;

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

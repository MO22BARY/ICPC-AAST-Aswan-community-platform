// src/lib/auth.ts
// Central NextAuth configuration — Credentials provider backed by Prisma,
// JWT session strategy (stateless, works well on Vercel's edge/serverless split).

import { createHash } from "crypto";
import { type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma, sameText } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { NEXTAUTH_SECRET } from "@/lib/auth-secret";
import { LOGIN_PAUSED } from "@/lib/login-pause";
import { checkRateLimit, clearRateLimit, peekRateLimit, recordRateLimitFailure } from "@/lib/rate-limit";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
// Ten wrong passwords on one account start a pause, not a lock: the next attempt
// still has its password checked, it just waits. A lock would let anyone who knows
// a username — the founder's, most of all — shut its owner out for the window.
const LOGIN_FAILURE_ALLOWANCE = 10;
const THROTTLED_ATTEMPT_DELAY_MS = 1500;
// The pause alone does not stop somebody who sends hundreds of guesses side by side. One
// address that misses one account this often is refused; its owner still gets in from any other.
const SAME_ADDRESS_ALLOWANCE = 20;
// Unknown usernames are the enumeration path, and no real account waits behind
// them, so that budget is spent per address instead. It is generous because a
// campus NAT puts a whole lab behind one IP.
const UNKNOWN_ACCOUNT_IP_ALLOWANCE = 30;

/** The client address as the platform reports it; undefined locally. */
function requestIp(headers: Record<string, string> | undefined): string {
  const forwarded = headers?.["x-forwarded-for"];
  return forwarded?.split(",")[0]?.trim() || headers?.["x-real-ip"] || "unknown";
}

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
  /** The account was deleted while its cookie was still signed in. */
  gone?: boolean;
  username: string | null;
  role: Role;
  squadId: string | null;
  titleColor: string | null;
  passwordStamp: string | null;
}

/**
 * Changes whenever the password does. A session carries the stamp it was opened with, so a new
 * password signs every other device out: whoever learned the old one does not stay in.
 */
const stampOf = (passwordHash: string) =>
  createHash("sha256").update(passwordHash).digest("base64url").slice(0, 16);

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
      async authorize(credentials, req) {
        if (!credentials?.username || !credentials?.password) return null;
        const username = credentials.username.trim();
        const ip = requestIp(req?.headers);

        const user = await prisma.user.findFirst({
          where: { username: sameText(username) },
        });
        if (!user || !user.passwordHash) {
          const ipKey = `login:ip:${ip}`;
          if (!peekRateLimit(ipKey, UNKNOWN_ACCOUNT_IP_ALLOWANCE).ok) return null;
          recordRateLimitFailure(ipKey, LOGIN_WINDOW_MS);
          return null;
        }

        // Counted per password: a new one, whoever set it, is not paused for guesses at the old one.
        const userKey = `login:user:${user.id}|${stampOf(user.passwordHash)}`;
        const addressKey = `${userKey}|${ip}`;
        const userThrottled = !peekRateLimit(userKey, LOGIN_FAILURE_ALLOWANCE).ok;
        // Counted before the password is checked, so guesses sent together all count.
        if (!checkRateLimit(addressKey, SAME_ADDRESS_ALLOWANCE, LOGIN_WINDOW_MS).ok) {
          throw new Error(LOGIN_PAUSED);
        }
        if (userThrottled) {
          await new Promise((resolve) => setTimeout(resolve, THROTTLED_ATTEMPT_DELAY_MS));
        }

        const isValid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!isValid) {
          recordRateLimitFailure(userKey, LOGIN_WINDOW_MS);
          return null;
        }

        // A good password wipes the account's debt; a run of typos is not held
        // against the next sign-in.
        clearRateLimit(userKey);
        clearRateLimit(addressKey);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          username: user.username,
          role: user.role,
          squadId: user.squadId,
          titleColor: user.titleColor,
          passwordStamp: stampOf(user.passwordHash),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      // On sign-in, `user` is populated by authorize(); persist it into the token.
      if (user) {
        const snapshot: RoleSnapshot = {
          at: Date.now(),
          username: user.username ?? null,
          role: (user as { role: Role }).role,
          squadId: (user as { squadId: string | null }).squadId,
          titleColor: (user as { titleColor?: string | null }).titleColor ?? null,
          passwordStamp: user.passwordStamp ?? null,
        };
        token.id = user.id;
        token.username = snapshot.username;
        token.role = snapshot.role;
        token.squadId = snapshot.squadId;
        token.titleColor = snapshot.titleColor;
        token.passwordStamp = snapshot.passwordStamp;
        roleSnapshots.set(String(user.id), snapshot);
        return token;
      }

      const id = token.id;
      if (!id) return token;

      let snapshot = roleSnapshots.get(id);
      let answered = true;
      const otherPassword = () =>
        Boolean(token.passwordStamp && snapshot && token.passwordStamp !== snapshot.passwordStamp);
      // The login page asks with `update` before it trusts a remembered session. Another password
      // is looked up again too: this server may be the one that has not heard of the new one.
      if (!snapshot || trigger === "update" || otherPassword() || Date.now() - snapshot.at >= ROLE_RECHECK_MS) {
        try {
          const viewer = await prisma.user.findUnique({
            where: { id },
            select: { username: true, role: true, squadId: true, titleColor: true, passwordHash: true },
          });
          snapshot = {
            at: Date.now(),
            gone: !viewer,
            username: viewer?.username ?? null,
            role: viewer?.role ?? Role.TRAINEE,
            squadId: viewer?.squadId ?? null,
            titleColor: viewer?.titleColor ?? null,
            passwordStamp: viewer ? stampOf(viewer.passwordHash) : null,
          };
          roleSnapshots.set(id, snapshot);
        } catch {
          // A pooler blip must not strip an active staff member mid-request, so the
          // last answer stands and the clock restarts instead of hammering the database.
          answered = false;
          if (snapshot) {
            snapshot = { ...snapshot, at: Date.now() };
            roleSnapshots.set(id, snapshot);
          }
        }
      }

      // Nobody is behind this cookie any more. Throwing here is how next-auth ends a JWT
      // session: it clears the cookie and answers "signed out", instead of a page that
      // looks signed in while /trainee keeps sending the visitor back to /login.
      if (snapshot?.gone) throw new Error("This account no longer exists");
      if (answered && otherPassword()) throw new Error("The password was changed");

      if (snapshot) {
        token.username = snapshot.username;
        token.role = snapshot.role;
        token.squadId = snapshot.squadId;
        token.titleColor = snapshot.titleColor;
        // Sessions opened before stamps existed get theirs here, so nobody is signed out for it.
        token.passwordStamp ??= snapshot.passwordStamp;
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

// src/types/next-auth.d.ts
// Type augmentation so `session.user.role` / `.id` / `.username` are typed everywhere.

import { Role } from "@prisma/client";
import { DefaultSession, DefaultUser } from "next-auth";
import { JWT as DefaultJWT } from "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      squadId: string | null;
      /** What the navbar names the signed-in account with, and the slug his profile lives under. */
      username: string | null;
      /** The community-role colour key, so the navbar can name him in that colour. */
      titleColor: string | null;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    role: Role;
    squadId: string | null;
    username?: string;
    titleColor?: string | null;
    passwordStamp?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id: string;
    role: Role;
    squadId: string | null;
    username?: string | null;
    titleColor?: string | null;
    passwordStamp?: string | null;
  }
}

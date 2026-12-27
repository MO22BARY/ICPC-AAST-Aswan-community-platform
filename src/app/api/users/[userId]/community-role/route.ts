// src/app/api/users/[userId]/community-role/route.ts
// The role word that sits beside any username in the community is the founder's
// to assign. The gate reads his username back from the database instead of
// trusting the token, so a promoted admin or a forged session cannot reach it.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { isTitleColorKey } from "@/lib/community-title";
import { FOUNDER_USERNAME, isFounder } from "@/lib/founder";
import { prisma } from "@/lib/prisma";

const communityRoleSchema = z
  .object({
    // An empty string clears the role, so one route both sets and unsets it.
    communityTitle: z
      .string()
      .trim()
      .max(24, "The community role must be 24 characters or fewer.")
      .regex(
        /^[\p{L}\p{M}\p{N}\s.'()-]*$/u,
        "The community role can only contain letters, digits and basic punctuation."
      ),
    titleColor: z
      .string()
      .trim()
      .refine((value) => value === "" || isTitleColorKey(value), "Unknown colour."),
  })
  .partial()
  .refine(
    (body) => body.communityTitle !== undefined || body.titleColor !== undefined,
    "Send at least one of communityTitle or titleColor."
  );

// PATCH /api/users/[userId]/community-role -> set or clear one account's role.
export async function PATCH(request: NextRequest, props: { params: Promise<{ userId: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const editor = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { username: true },
  });
  if (!editor || !isFounder(editor.username)) {
    return NextResponse.json(
      { error: `Only ${FOUNDER_USERNAME} assigns community roles.` },
      { status: 403 }
    );
  }

  const parsed = communityRoleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const data: Prisma.UserUpdateInput = {};
  if (parsed.data.communityTitle !== undefined) data.communityTitle = parsed.data.communityTitle || null;
  if (parsed.data.titleColor !== undefined) data.titleColor = parsed.data.titleColor || null;

  const user = await prisma.user
    .update({
      where: { id: params.userId },
      data,
      select: { id: true, username: true, communityTitle: true, titleColor: true },
    })
    .catch((err: unknown) => {
      // P2025 = the account was deleted mid-edit -> a 404, not a raw 500.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return null;
      throw err;
    });

  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

  revalidatePath("/", "layout");
  refreshStandings();
  revalidatePath(`/profile/${user.username}`);
  return NextResponse.json({ success: true, user });
}

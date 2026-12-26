// src/app/api/users/me/profile/route.ts
// Self-service profile editing for the signed-in user: full name and avatar /
// cover image. Images go to Vercel Blob; only the public URL is stored. A
// community role is the owner's to assign, never a self-service field.
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { refreshStandings } from "@/lib/standings-cache";
import { del, put } from "@vercel/blob";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

// The image bytes pass through this function on their way to Blob, so a 4 MB
// cover from a phone needs more than the platform default to finish uploading.
export const maxDuration = 60;

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

type Kind = "avatar" | "cover";

const KINDS: Kind[] = ["avatar", "cover"];

const MAX_BYTES: Record<Kind, number> = {
  avatar: 2 * 1024 * 1024,
  cover: 4 * 1024 * 1024,
};

const fullNameField = z
  .string()
  .trim()
  .min(2, "Full name needs at least 2 characters.")
  .max(60, "Full name must be 60 characters or fewer.")
  .regex(
    /^[\p{L}\p{M}\p{N}\s.'()-]+$/u,
    "Full name can only contain letters, digits and basic punctuation."
  );

const profileSchema = z
  .object({ name: fullNameField })
  // Strict, so a client still sending a community role gets told it moved rather
  // than watching the field it typed get dropped in silence.
  .strict();

async function sessionUserId() {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

function isStoredBlob(url: string | null | undefined) {
  return Boolean(url && /^https:\/\/(?:[^/]+\.)?blob\.vercel-storage\.com\//.test(url));
}

/** Verify actual image file magic bytes so spoofed Content-Type headers are rejected. */
async function hasValidImageMagicBytes(file: File, mimeType: string): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (bytes.length < 4) return false;
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === "image/gif") {
    return (
      bytes.length >= 6 &&
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38 &&
      (bytes[4] === 0x37 || bytes[4] === 0x39) &&
      bytes[5] === 0x61
    );
  }
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

/** Best-effort: an orphaned blob is a storage cost, not a correctness problem. */
async function forgetBlob(url: string | null | undefined) {
  if (!url || !isStoredBlob(url)) return;
  try {
    await del(url);
  } catch (error) {
    console.error("profile: could not delete previous blob", error);
  }
}

// PATCH /api/users/me/profile -> rename the signed-in user.
export async function PATCH(request: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = profileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { name: parsed.data.name },
    select: { name: true },
  });

  revalidatePath("/trainee");
  revalidatePath("/", "layout");
  refreshStandings();
  return NextResponse.json({ success: true, ...updated });
}

// POST /api/users/me/profile -> multipart upload (kind=avatar|cover, file)
export async function POST(request: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limit = checkRateLimit(`profile-upload:${userId}`, 20, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many uploads. Try again in a few minutes." }, { status: 429 });
  }

  const form = await request.formData().catch(() => null);
  const kind = String(form?.get("kind") ?? "") as Kind;
  const file = form?.get("file");

  if (!KINDS.includes(kind)) {
    return NextResponse.json({ error: "kind must be avatar or cover." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "No file received." }, { status: 400 });
  }

  const extension = IMAGE_EXTENSIONS[file.type];
  if (!extension) {
    return NextResponse.json({ error: "Only JPG, PNG, WEBP or GIF images are allowed." }, { status: 400 });
  }
  if (file.size > MAX_BYTES[kind]) {
    const mb = Math.round(MAX_BYTES[kind] / (1024 * 1024));
    return NextResponse.json({ error: `Image is too large. Maximum ${mb} MB.` }, { status: 400 });
  }
  if (!(await hasValidImageMagicBytes(file, file.type))) {
    return NextResponse.json(
      { error: "The uploaded file does not match a valid JPG, PNG, WEBP or GIF image." },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { image: true, coverImage: true },
  });
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

  const previous = kind === "avatar" ? user.image : user.coverImage;

  let url: string;
  try {
    const blob = await put(`profiles/${userId}/${kind}.${extension}`, file, {
      access: "public",
      addRandomSuffix: true,
      contentType: file.type,
    });
    url = blob.url;
  } catch (error) {
    console.error("profile: blob upload failed", error);
    const message = process.env.BLOB_READ_WRITE_TOKEN
      ? "Vercel Blob rejected the upload. The store must be created with public access."
      : "File storage is not configured on this deployment.";
    return NextResponse.json({ error: message }, { status: 503 });
  }

  await prisma.user.update({
    where: { id: userId },
    data: kind === "avatar" ? { image: url } : { coverImage: url },
  });
  await forgetBlob(previous);

  revalidatePath("/trainee");
  revalidatePath("/", "layout");
  refreshStandings();
  return NextResponse.json({ success: true, url });
}

// DELETE /api/users/me/profile?kind=avatar|cover -> back to the fallback image
export async function DELETE(request: NextRequest) {
  const userId = await sessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const kind = request.nextUrl.searchParams.get("kind") as Kind | null;
  if (!kind || !KINDS.includes(kind)) {
    return NextResponse.json({ error: "kind must be avatar or cover." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { image: true, coverImage: true },
  });
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

  const previous = kind === "avatar" ? user.image : user.coverImage;

  await prisma.user.update({
    where: { id: userId },
    data: kind === "avatar" ? { image: null } : { coverImage: null },
  });
  await forgetBlob(previous);

  revalidatePath("/trainee");
  revalidatePath("/", "layout");
  refreshStandings();
  return NextResponse.json({ success: true });
}

-- Trainee profiles get a Codeforces-style cover image next to the existing
-- avatar column. Both hold a public Vercel Blob URL, nullable so every
-- account created before this keeps rendering the Codeforces avatar fallback.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "coverImage" TEXT;

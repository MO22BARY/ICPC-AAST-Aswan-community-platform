-- Add custom problemCount and optional topic tags filter to Duel.
ALTER TABLE "Duel" ADD COLUMN IF NOT EXISTS "problemCount" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Duel" ADD COLUMN IF NOT EXISTS "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

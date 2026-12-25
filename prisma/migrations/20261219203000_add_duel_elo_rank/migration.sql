-- Add 1v1 Duels Elo rating on User and per-match Elo deltas on Duel
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "duelRating" INTEGER,
  ADD COLUMN IF NOT EXISTS "duelMaxRating" INTEGER;

ALTER TABLE "Duel"
  ADD COLUMN IF NOT EXISTS "challengerDelta" INTEGER,
  ADD COLUMN IF NOT EXISTS "opponentDelta" INTEGER;

CREATE INDEX IF NOT EXISTS "User_duelRating_idx" ON "User"("duelRating");

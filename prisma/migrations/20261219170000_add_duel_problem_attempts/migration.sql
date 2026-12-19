-- Track real Codeforces wrong-attempt counts per player on each DuelProblem
ALTER TABLE "DuelProblem"
  ADD COLUMN IF NOT EXISTS "challengerAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "opponentAttempts" INTEGER NOT NULL DEFAULT 0;

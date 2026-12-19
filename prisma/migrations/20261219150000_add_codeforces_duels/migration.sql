-- Add 1v1 Codeforces Duels (Sprint & Lockout) and capped Duel XP types.
ALTER TYPE "XpType" ADD VALUE IF NOT EXISTS 'DUEL_WIN';
ALTER TYPE "XpType" ADD VALUE IF NOT EXISTS 'DUEL_PARTICIPATION';

DO $$ BEGIN
  CREATE TYPE "DuelMode" AS ENUM ('SPRINT', 'LOCKOUT');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "DuelStatus" AS ENUM ('WAITING', 'ACTIVE', 'COMPLETED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "Duel" (
  "id" TEXT NOT NULL,
  "mode" "DuelMode" NOT NULL DEFAULT 'SPRINT',
  "status" "DuelStatus" NOT NULL DEFAULT 'WAITING',
  "ratingMin" INTEGER NOT NULL DEFAULT 800,
  "ratingMax" INTEGER NOT NULL DEFAULT 1000,
  "durationMinutes" INTEGER NOT NULL DEFAULT 30,
  "challengerId" TEXT NOT NULL,
  "opponentId" TEXT,
  "winnerId" TEXT,
  "challengerScore" INTEGER NOT NULL DEFAULT 0,
  "opponentScore" INTEGER NOT NULL DEFAULT 0,
  "startedAt" TIMESTAMP(3),
  "endsAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "lastSyncedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Duel_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "DuelProblem" (
  "id" TEXT NOT NULL,
  "duelId" TEXT NOT NULL,
  "order" INTEGER NOT NULL,
  "points" INTEGER NOT NULL DEFAULT 100,
  "contestId" INTEGER NOT NULL,
  "index" TEXT NOT NULL,
  "problemId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "rating" INTEGER,
  "problemUrl" TEXT NOT NULL,
  "solvedById" TEXT,
  "solvedAt" TIMESTAMP(3),
  CONSTRAINT "DuelProblem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Duel_status_createdAt_idx" ON "Duel"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Duel_challengerId_status_idx" ON "Duel"("challengerId", "status");
CREATE INDEX IF NOT EXISTS "Duel_opponentId_status_idx" ON "Duel"("opponentId", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "DuelProblem_duelId_order_key" ON "DuelProblem"("duelId", "order");
CREATE INDEX IF NOT EXISTS "DuelProblem_duelId_idx" ON "DuelProblem"("duelId");

ALTER TABLE "Duel" ADD CONSTRAINT "Duel_challengerId_fkey" FOREIGN KEY ("challengerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Duel" ADD CONSTRAINT "Duel_opponentId_fkey" FOREIGN KEY ("opponentId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Duel" ADD CONSTRAINT "Duel_winnerId_fkey" FOREIGN KEY ("winnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DuelProblem" ADD CONSTRAINT "DuelProblem_duelId_fkey" FOREIGN KEY ("duelId") REFERENCES "Duel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DuelProblem" ADD CONSTRAINT "DuelProblem_solvedById_fkey" FOREIGN KEY ("solvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

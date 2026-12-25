-- Community Contests (Gyms) with Codeforces Round dynamic decaying scores
DO $$ BEGIN
  CREATE TYPE "ContestStatus" AS ENUM ('UPCOMING', 'LIVE', 'ENDED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "Contest" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "durationMinutes" INTEGER NOT NULL DEFAULT 120,
  "status" "ContestStatus" NOT NULL DEFAULT 'UPCOMING',
  "createdById" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3),
  "endsAt" TIMESTAMP(3),
  "endedAt" TIMESTAMP(3),
  "lastSyncedAt" TIMESTAMP(3),
  "xpAwarded" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Contest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ContestProblem" (
  "id" TEXT NOT NULL,
  "contestId" TEXT NOT NULL,
  "order" INTEGER NOT NULL,
  "label" TEXT NOT NULL,
  "contestIdCf" INTEGER NOT NULL,
  "index" TEXT NOT NULL,
  "problemId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "rating" INTEGER,
  "problemUrl" TEXT NOT NULL,
  "basePoints" INTEGER NOT NULL DEFAULT 1000,
  CONSTRAINT "ContestProblem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ContestParticipant" (
  "id" TEXT NOT NULL,
  "contestId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "totalScore" INTEGER NOT NULL DEFAULT 0,
  "solvedCount" INTEGER NOT NULL DEFAULT 0,
  "lastSolveAt" TIMESTAMP(3),
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContestParticipant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ContestSubmission" (
  "id" TEXT NOT NULL,
  "contestId" TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "problemId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "solved" BOOLEAN NOT NULL DEFAULT false,
  "pointsEarned" INTEGER NOT NULL DEFAULT 0,
  "wrongAttempts" INTEGER NOT NULL DEFAULT 0,
  "solvedAt" TIMESTAMP(3),
  "solveMinute" INTEGER,
  CONSTRAINT "ContestSubmission_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Contest_status_createdAt_idx" ON "Contest"("status", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "ContestProblem_contestId_order_key" ON "ContestProblem"("contestId", "order");
CREATE INDEX IF NOT EXISTS "ContestProblem_contestId_idx" ON "ContestProblem"("contestId");
CREATE UNIQUE INDEX IF NOT EXISTS "ContestParticipant_contestId_userId_key" ON "ContestParticipant"("contestId", "userId");
CREATE INDEX IF NOT EXISTS "ContestParticipant_contestId_totalScore_idx" ON "ContestParticipant"("contestId", "totalScore");
CREATE UNIQUE INDEX IF NOT EXISTS "ContestSubmission_participantId_problemId_key" ON "ContestSubmission"("participantId", "problemId");
CREATE INDEX IF NOT EXISTS "ContestSubmission_contestId_userId_idx" ON "ContestSubmission"("contestId", "userId");

ALTER TABLE "Contest"
  ADD CONSTRAINT "Contest_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContestProblem"
  ADD CONSTRAINT "ContestProblem_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContestParticipant"
  ADD CONSTRAINT "ContestParticipant_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContestParticipant"
  ADD CONSTRAINT "ContestParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContestSubmission"
  ADD CONSTRAINT "ContestSubmission_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContestSubmission"
  ADD CONSTRAINT "ContestSubmission_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "ContestParticipant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContestSubmission"
  ADD CONSTRAINT "ContestSubmission_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "ContestProblem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ContestSubmission"
  ADD CONSTRAINT "ContestSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

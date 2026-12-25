-- Team duels: two to six sides, judged together on Codeforces.
-- CreateEnum
CREATE TYPE "TeamDuelRules" AS ENUM ('ICPC', 'LOCKOUT');

-- CreateEnum
CREATE TYPE "TeamDuelStatus" AS ENUM ('LOBBY', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "TeamDuel" (
    "id" TEXT NOT NULL,
    "hostId" TEXT,
    "status" "TeamDuelStatus" NOT NULL DEFAULT 'LOBBY',
    "rules" "TeamDuelRules" NOT NULL DEFAULT 'ICPC',
    "teams" INTEGER NOT NULL,
    "teamSize" INTEGER NOT NULL,
    "problemCount" INTEGER NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "ratingMin" INTEGER NOT NULL,
    "ratingMax" INTEGER NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "startedAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "winnerTeam" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamDuel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamDuelPlayer" (
    "id" TEXT NOT NULL,
    "duelId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "team" INTEGER NOT NULL,
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "leftAt" TIMESTAMP(3),
    "checkedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamDuelPlayer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamDuelProblem" (
    "id" TEXT NOT NULL,
    "duelId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "points" INTEGER NOT NULL,
    "problemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rating" INTEGER,
    "url" TEXT NOT NULL,

    CONSTRAINT "TeamDuelProblem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamDuelSubmission" (
    "id" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "cfId" INTEGER NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamDuelSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TeamDuel_status_createdAt_idx" ON "TeamDuel"("status", "createdAt");

-- CreateIndex
CREATE INDEX "TeamDuelPlayer_userId_idx" ON "TeamDuelPlayer"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamDuelPlayer_duelId_userId_key" ON "TeamDuelPlayer"("duelId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamDuelProblem_duelId_order_key" ON "TeamDuelProblem"("duelId", "order");

-- CreateIndex
CREATE INDEX "TeamDuelSubmission_problemId_idx" ON "TeamDuelSubmission"("problemId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamDuelSubmission_playerId_cfId_key" ON "TeamDuelSubmission"("playerId", "cfId");

-- AddForeignKey
ALTER TABLE "TeamDuel" ADD CONSTRAINT "TeamDuel_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamDuelPlayer" ADD CONSTRAINT "TeamDuelPlayer_duelId_fkey" FOREIGN KEY ("duelId") REFERENCES "TeamDuel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamDuelPlayer" ADD CONSTRAINT "TeamDuelPlayer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamDuelProblem" ADD CONSTRAINT "TeamDuelProblem_duelId_fkey" FOREIGN KEY ("duelId") REFERENCES "TeamDuel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamDuelSubmission" ADD CONSTRAINT "TeamDuelSubmission_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "TeamDuelProblem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamDuelSubmission" ADD CONSTRAINT "TeamDuelSubmission_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "TeamDuelPlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

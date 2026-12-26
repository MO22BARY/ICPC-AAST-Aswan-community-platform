-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DuelMode" ADD VALUE 'ICPC';
ALTER TYPE "DuelMode" ADD VALUE 'FREESTYLE';

-- AlterEnum
ALTER TYPE "TeamDuelRules" ADD VALUE 'SPRINT';

-- AlterTable
ALTER TABLE "Duel" ADD COLUMN     "avoidTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "challengerPick" TEXT,
ADD COLUMN     "customProblems" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "ending" TEXT,
ADD COLUMN     "freezeMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "minutesPerProblem" INTEGER,
ADD COLUMN     "rated" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "sinceYear" INTEGER;

-- AlterTable
ALTER TABLE "DuelProblem" ADD COLUMN     "forId" TEXT;

-- AlterTable
ALTER TABLE "TeamDuel" ADD COLUMN     "avoidTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "customProblems" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "freezeMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "minutesPerProblem" INTEGER,
ADD COLUMN     "sinceYear" INTEGER;

-- CreateTable
CREATE TABLE "DuelSubmission" (
    "id" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cfId" INTEGER NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DuelSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DuelSubmission_problemId_cfId_key" ON "DuelSubmission"("problemId", "cfId");

-- AddForeignKey
ALTER TABLE "DuelSubmission" ADD CONSTRAINT "DuelSubmission_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "DuelProblem"("id") ON DELETE CASCADE ON UPDATE CASCADE;


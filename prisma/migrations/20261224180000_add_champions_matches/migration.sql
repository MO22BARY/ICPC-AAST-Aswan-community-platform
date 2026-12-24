-- CreateEnum
CREATE TYPE "ChampionsRound" AS ENUM ('LEAGUE', 'PLAYOFF', 'R16', 'QF', 'SF', 'FINAL');

-- CreateEnum
CREATE TYPE "ChampionsMatchStatus" AS ENUM ('SCHEDULED', 'LIVE', 'FINISHED');

-- CreateEnum
CREATE TYPE "ChampionsPeriod" AS ENUM ('NORMAL', 'EXTRA', 'PENALTIES');

-- CreateEnum
CREATE TYPE "ChampionsDecision" AS ENUM ('PLAY', 'EXTRA', 'PENALTIES', 'RANK', 'WALKOVER', 'VOID');

-- DropIndex
DROP INDEX "ChampionsMatch_editionId_homeId_awayId_key";

-- AlterTable
ALTER TABLE "ChampionsEdition" ADD COLUMN     "ratingMax" INTEGER NOT NULL DEFAULT 1200,
ADD COLUMN     "ratingMin" INTEGER NOT NULL DEFAULT 800,
ADD COLUMN     "roundDays" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "syncedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ChampionsEntry" ADD COLUMN     "rank" INTEGER,
ADD COLUMN     "slot" INTEGER;

-- AlterTable
ALTER TABLE "ChampionsMatch" ADD COLUMN     "awayCards" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "awayGoals" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "awayPens" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "awayReadyAt" TIMESTAMP(3),
ADD COLUMN     "checkedAt" TIMESTAMP(3),
ADD COLUMN     "decidedBy" "ChampionsDecision",
ADD COLUMN     "endsAt" TIMESTAMP(3),
ADD COLUMN     "finishedAt" TIMESTAMP(3),
ADD COLUMN     "homeCards" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "homeGoals" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "homePens" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "homeReadyAt" TIMESTAMP(3),
ADD COLUMN     "period" "ChampionsPeriod" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "playBy" TIMESTAMP(3),
ADD COLUMN     "round" "ChampionsRound" NOT NULL DEFAULT 'LEAGUE',
ADD COLUMN     "slot" INTEGER,
ADD COLUMN     "startedAt" TIMESTAMP(3),
ADD COLUMN     "status" "ChampionsMatchStatus" NOT NULL DEFAULT 'SCHEDULED',
ADD COLUMN     "syncedAt" TIMESTAMP(3),
ADD COLUMN     "topic" TEXT,
ADD COLUMN     "winnerId" TEXT;

-- CreateTable
CREATE TABLE "ChampionsProblem" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "period" "ChampionsPeriod" NOT NULL,
    "order" INTEGER NOT NULL,
    "problemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rating" INTEGER,
    "url" TEXT NOT NULL,
    "scorerId" TEXT,
    "scoredAt" TIMESTAMP(3),

    CONSTRAINT "ChampionsProblem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChampionsProblem_matchId_order_key" ON "ChampionsProblem"("matchId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "ChampionsMatch_editionId_round_homeId_awayId_key" ON "ChampionsMatch"("editionId", "round", "homeId", "awayId");

-- CreateIndex
CREATE UNIQUE INDEX "ChampionsMatch_editionId_round_slot_key" ON "ChampionsMatch"("editionId", "round", "slot");

-- AddForeignKey
ALTER TABLE "ChampionsProblem" ADD CONSTRAINT "ChampionsProblem_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "ChampionsMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;


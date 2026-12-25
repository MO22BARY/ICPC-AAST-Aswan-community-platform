-- CreateEnum
CREATE TYPE "ChampionsStatus" AS ENUM ('REGISTRATION', 'DRAWING', 'DRAWN', 'CANCELLED');

-- CreateTable
CREATE TABLE "ChampionsEdition" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "players" INTEGER NOT NULL DEFAULT 18,
    "status" "ChampionsStatus" NOT NULL DEFAULT 'REGISTRATION',
    "createdById" TEXT,
    "drawStep" INTEGER NOT NULL DEFAULT 0,
    "calendarAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChampionsEdition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChampionsEntry" (
    "id" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "seed" INTEGER,
    "pot" INTEGER,
    "drawOrder" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChampionsEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChampionsMatch" (
    "id" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "matchday" INTEGER NOT NULL,
    "homeId" TEXT NOT NULL,
    "awayId" TEXT NOT NULL,

    CONSTRAINT "ChampionsMatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChampionsEdition_status_createdAt_idx" ON "ChampionsEdition"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ChampionsEntry_userId_idx" ON "ChampionsEntry"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ChampionsEntry_editionId_userId_key" ON "ChampionsEntry"("editionId", "userId");

-- CreateIndex
CREATE INDEX "ChampionsMatch_editionId_matchday_idx" ON "ChampionsMatch"("editionId", "matchday");

-- CreateIndex
CREATE INDEX "ChampionsMatch_awayId_idx" ON "ChampionsMatch"("awayId");

-- CreateIndex
CREATE UNIQUE INDEX "ChampionsMatch_editionId_homeId_awayId_key" ON "ChampionsMatch"("editionId", "homeId", "awayId");

-- AddForeignKey
ALTER TABLE "ChampionsEdition" ADD CONSTRAINT "ChampionsEdition_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChampionsEntry" ADD CONSTRAINT "ChampionsEntry_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "ChampionsEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChampionsEntry" ADD CONSTRAINT "ChampionsEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChampionsMatch" ADD CONSTRAINT "ChampionsMatch_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "ChampionsEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChampionsMatch" ADD CONSTRAINT "ChampionsMatch_homeId_fkey" FOREIGN KEY ("homeId") REFERENCES "ChampionsEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChampionsMatch" ADD CONSTRAINT "ChampionsMatch_awayId_fkey" FOREIGN KEY ("awayId") REFERENCES "ChampionsEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;


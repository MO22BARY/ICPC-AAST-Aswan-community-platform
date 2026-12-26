-- A Champions League side can be a team. Single players become a side of one.
-- AlterTable
ALTER TABLE "ChampionsEdition" ADD COLUMN     "teamSize" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "ChampionsEntry" ADD COLUMN     "name" TEXT;

-- CreateTable
CREATE TABLE "ChampionsMember" (
    "id" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChampionsMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChampionsMember_entryId_idx" ON "ChampionsMember"("entryId");

-- CreateIndex
CREATE INDEX "ChampionsMember_userId_idx" ON "ChampionsMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ChampionsMember_editionId_userId_key" ON "ChampionsMember"("editionId", "userId");

-- AddForeignKey
ALTER TABLE "ChampionsMember" ADD CONSTRAINT "ChampionsMember_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "ChampionsEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChampionsMember" ADD CONSTRAINT "ChampionsMember_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "ChampionsEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChampionsMember" ADD CONSTRAINT "ChampionsMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Everybody already in a league plays for their own entry.
INSERT INTO "ChampionsMember" ("id", "editionId", "entryId", "userId", "createdAt")
SELECT 'cm_' || "id", "editionId", "id", "userId", "createdAt" FROM "ChampionsEntry";

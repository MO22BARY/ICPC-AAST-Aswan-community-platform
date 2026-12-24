-- The host shapes the league: any field from 4 to 36, its length, its bracket, its matches.
ALTER TABLE "ChampionsEdition" ADD COLUMN     "bracket" INTEGER NOT NULL DEFAULT 8,
ADD COLUMN     "matchMinutes" INTEGER NOT NULL DEFAULT 45,
ADD COLUMN     "matchProblems" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "matchesEach" INTEGER NOT NULL DEFAULT 4,
ADD COLUMN     "playoffs" BOOLEAN NOT NULL DEFAULT true;

-- Editions opened under the four fixed sizes keep the format they were opened with.
UPDATE "ChampionsEdition" SET "bracket" = 4 WHERE "players" = 12;
UPDATE "ChampionsEdition" SET "matchesEach" = 8 WHERE "players" IN (24, 36);
UPDATE "ChampionsEdition" SET "bracket" = 16 WHERE "players" = 36;

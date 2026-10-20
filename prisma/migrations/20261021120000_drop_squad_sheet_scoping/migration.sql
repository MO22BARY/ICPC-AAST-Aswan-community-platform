-- Drop squad-scoped sheets: trainees now see exactly the sheets tagged with
-- their derived level, so Sheet.visibility / Sheet.squadId are removed.
-- Safe on live data: zero SQUAD-visibility sheets exist at time of writing.

-- AlterTable
ALTER TABLE "Sheet" DROP CONSTRAINT IF EXISTS "Sheet_squadId_fkey";
DROP INDEX IF EXISTS "Sheet_squadId_idx";
DROP INDEX IF EXISTS "Sheet_visibility_level_idx";
ALTER TABLE "Sheet" DROP COLUMN "visibility";
ALTER TABLE "Sheet" DROP COLUMN "squadId";

-- Level is the single scoping key now: no sheet may exist without one.
-- (Live data check: the only row, "Week 1", already carries level 1.)
DELETE FROM "Task" WHERE "sheetId" IN (SELECT id FROM "Sheet" WHERE "level" IS NULL);
DELETE FROM "Sheet" WHERE "level" IS NULL;
ALTER TABLE "Sheet" ALTER COLUMN "level" SET NOT NULL;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Sheet_level_idx" ON "Sheet"("level");

-- DropEnum
DROP TYPE IF EXISTS "Visibility";

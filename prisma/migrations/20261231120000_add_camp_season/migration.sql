-- AlterTable
ALTER TABLE "Sheet" ADD COLUMN     "camp" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Material" ADD COLUMN     "camp" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "XpTransaction" ADD COLUMN     "pastSeason" BOOLEAN NOT NULL DEFAULT false;

-- DropIndex
DROP INDEX "Material_level_week_key";

-- CreateIndex
CREATE UNIQUE INDEX "Material_camp_level_week_key" ON "Material"("camp", "level", "week");

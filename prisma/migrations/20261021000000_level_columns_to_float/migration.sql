-- Level 0.5 (Accelerated) is a real training tier, so the level columns that
-- gate global roadmap sheets and Learning Hub materials must hold fractions.

-- AlterTable
ALTER TABLE "Material" ALTER COLUMN "level" SET DATA TYPE DOUBLE PRECISION,
ALTER COLUMN "group" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Sheet" ALTER COLUMN "level" SET DATA TYPE DOUBLE PRECISION;

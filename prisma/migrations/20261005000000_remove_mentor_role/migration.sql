-- Remove the MENTOR role entirely. The community now has exactly two roles:
-- ADMIN and TRAINEE. Mentorship (Squad.mentorId) is dropped, existing mentor
-- accounts are deleted (their cascading rows go with them), and any sheet a
-- mentor authored is re-attributed to an admin so no content is lost.

-- 1. Re-attribute mentor-authored sheets to the senior-most admin so the
--    required `Sheet.createdById` foreign key still resolves. Guarded by the
--    EXISTS check so this is a no-op (and the later DELETE fails loudly rather
--    than silently corrupting data) if there is no admin account.
UPDATE "Sheet"
SET "createdById" = (SELECT "id" FROM "User" WHERE "role" = 'ADMIN' ORDER BY "createdAt" ASC LIMIT 1)
WHERE "createdById" IN (SELECT "id" FROM "User" WHERE "role" = 'MENTOR')
  AND EXISTS (SELECT 1 FROM "User" WHERE "role" = 'ADMIN');

-- 2. Drop the squad -> mentor relationship.
DROP INDEX IF EXISTS "Squad_mentorId_idx";
ALTER TABLE "Squad" DROP CONSTRAINT IF EXISTS "Squad_mentorId_fkey";
ALTER TABLE "Squad" DROP COLUMN IF EXISTS "mentorId";

-- 3. Delete the mentor accounts (handles, submissions, progress, XP ledger,
--    attendance, puzzle/material solves, accounts and sessions cascade).
DELETE FROM "User" WHERE "role" = 'MENTOR';

-- 4. Replace the Role enum without the MENTOR value (Postgres cannot drop an
--    enum value in place).
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TYPE "Role" RENAME TO "Role_old";
CREATE TYPE "Role" AS ENUM ('ADMIN', 'TRAINEE');
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role" USING ("role"::text::"Role");
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'TRAINEE';
DROP TYPE "Role_old";

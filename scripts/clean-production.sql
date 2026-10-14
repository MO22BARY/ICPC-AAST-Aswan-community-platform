-- Production cleanup: preserve the database schema and ADMIN users only.
-- Review the target database and take a Neon backup before running.
BEGIN;

-- Remove user activity and dependent records first.
DELETE FROM "Attendance";
DELETE FROM "TaskProgress";
DELETE FROM "PuzzleSolve";
DELETE FROM "MaterialSolve";
DELETE FROM "Submission";
DELETE FROM "PlatformHandle";
DELETE FROM "XpTransaction";
DELETE FROM "Account";
DELETE FROM "Session";
DELETE FROM "VerificationToken";

-- Remove all seeded/content records.
DELETE FROM "CommunitySession";
DELETE FROM "DailyPuzzle";
DELETE FROM "Material";
DELETE FROM "Task";
DELETE FROM "Sheet";
DELETE FROM "TrainingRoom";
DELETE FROM "Announcement";

-- Users reference squads, so detach them before removing all squads.
UPDATE "User" SET "squadId" = NULL;
DELETE FROM "Squad";

-- Keep administrator accounts only. New users can register cleanly afterward.
DELETE FROM "User" WHERE "role" <> 'ADMIN';

COMMIT;

-- Verification queries (should show only the intended admin accounts/content counts).
SELECT "role", COUNT(*) AS "count" FROM "User" GROUP BY "role" ORDER BY "role";
SELECT
  (SELECT COUNT(*) FROM "Squad") AS "squads",
  (SELECT COUNT(*) FROM "Sheet") AS "sheets",
  (SELECT COUNT(*) FROM "CommunitySession") AS "sessions",
  (SELECT COUNT(*) FROM "DailyPuzzle") AS "puzzles",
  (SELECT COUNT(*) FROM "Material") AS "materials",
  (SELECT COUNT(*) FROM "TrainingRoom") AS "rooms",
  (SELECT COUNT(*) FROM "Announcement") AS "announcements";

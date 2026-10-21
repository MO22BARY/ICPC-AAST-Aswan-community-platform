-- "Make active" (+5 XP) is retired: attendance pays one flat tier
-- (+30, or +50 when the session is a bootcamp) and nothing else.
ALTER TABLE "Attendance" DROP COLUMN "activeInSession";

-- PostgreSQL has no ALTER TYPE ... DROP VALUE, so the unused 'ATTENDANCE_ACTIVE'
-- label must stay in the "XpType" enum type. Verified 2026-10-21: zero ledger rows
-- carry it, so no read can ever return a value the Prisma client no longer knows.

-- A staff member's place in the community ("Admin : V-lead") and the colour it
-- is painted in. Both nullable so every existing account keeps the plain
-- role-derived label; trainees never write these columns.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "communityTitle" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "titleColor" TEXT;

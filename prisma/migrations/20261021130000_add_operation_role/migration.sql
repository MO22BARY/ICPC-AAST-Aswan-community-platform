-- Add the OPERATION role: community staff who record attendance for trainees
-- and hold no other admin power. The value is appended last so the existing
-- Postgres enum ordering (and any role sorting) stays exactly as it is.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'OPERATION';

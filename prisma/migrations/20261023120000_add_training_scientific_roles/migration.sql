-- Two more staff roles: TRAINING runs the learning hub and the daily challenge,
-- SCIENTIFIC owns the Codeforces sheets. Like OPERATION, the values are appended
-- last so the existing Postgres enum ordering (and any role sorting) stays as it is.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'TRAINING';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SCIENTIFIC';

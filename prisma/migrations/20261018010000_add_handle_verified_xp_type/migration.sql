-- AlterEnum
-- Gives the Codeforces verification bonus its own ledger type instead of
-- hiding it inside MANUAL_ADJUSTMENT.
ALTER TYPE "XpType" ADD VALUE 'HANDLE_VERIFIED';

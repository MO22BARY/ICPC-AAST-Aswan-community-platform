-- Persist the bootcamp flag on community sessions so the +50 XP tier is
-- decided by admin-controlled data, not a client-supplied request body field.
ALTER TABLE "CommunitySession" ADD COLUMN "isBootcamp" BOOLEAN NOT NULL DEFAULT false;

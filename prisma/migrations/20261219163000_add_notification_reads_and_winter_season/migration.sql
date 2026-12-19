-- Persist per-user read notifications across logins/devices, and set Winter Camp 2027 start date (Jan 16, 2027).
CREATE TABLE IF NOT EXISTS "NotificationRead" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NotificationRead_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "NotificationRead_userId_key_key" ON "NotificationRead"("userId", "key");
CREATE INDEX IF NOT EXISTS "NotificationRead_userId_idx" ON "NotificationRead"("userId");

DO $$ BEGIN
  ALTER TABLE "NotificationRead" ADD CONSTRAINT "NotificationRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

INSERT INTO "PlatformSetting" ("key", "value", "updatedAt")
VALUES ('winter_camp_start_date', '2027-01-16', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

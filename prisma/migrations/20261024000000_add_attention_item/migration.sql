-- The sidebar's "Pay attention" block: an upcoming contest or deadline with a
-- live countdown and an optional registration link. Admin and Scientific edit it,
-- so the rows are read by every signed-in member but written by nobody else.
CREATE TABLE IF NOT EXISTS "AttentionItem" (
  "id" TEXT NOT NULL,
  "label" TEXT NOT NULL DEFAULT 'Before contest',
  "title" TEXT NOT NULL,
  "url" TEXT,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "note" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AttentionItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AttentionItem_isActive_startsAt_idx" ON "AttentionItem"("isActive", "startsAt");

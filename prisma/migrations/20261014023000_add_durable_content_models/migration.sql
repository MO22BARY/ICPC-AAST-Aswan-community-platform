CREATE TABLE "TrainingRoom" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roomNumber" TEXT NOT NULL,
    "building" TEXT NOT NULL,
    "days" TEXT NOT NULL,
    "hours" TEXT NOT NULL,
    "assignedGroupId" TEXT NOT NULL,
    "assignedGroupName" TEXT NOT NULL,
    "coachName" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 35,
    "notes" TEXT,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "meetingUrl" TEXT,
    "meetingPlatform" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TrainingRoom_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TrainingRoom_assignedGroupId_idx" ON "TrainingRoom"("assignedGroupId");

CREATE TABLE "Announcement" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "location" TEXT,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "actionLabel" TEXT,
    "actionTab" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Announcement_isPinned_createdAt_idx" ON "Announcement"("isPinned", "createdAt");

ALTER TABLE "Material" ADD COLUMN "group" TEXT NOT NULL DEFAULT 'General';

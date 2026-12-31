-- CreateEnum
CREATE TYPE "CampStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- AlterTable
ALTER TABLE "Squad" ADD COLUMN     "campLevel" INTEGER;

-- CreateTable
CREATE TABLE "CampRegistration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "university" TEXT NOT NULL,
    "studyYear" TEXT NOT NULL,
    "whatsapp" TEXT,
    "level" INTEGER NOT NULL,
    "status" "CampStatus" NOT NULL DEFAULT 'PENDING',
    "rejectReason" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "previousSquadId" TEXT,
    "previousLevel" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CampRegistration_userId_key" ON "CampRegistration"("userId");

-- CreateIndex
CREATE INDEX "CampRegistration_status_idx" ON "CampRegistration"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Squad_campLevel_key" ON "Squad"("campLevel");

-- AddForeignKey
ALTER TABLE "CampRegistration" ADD CONSTRAINT "CampRegistration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampRegistration" ADD CONSTRAINT "CampRegistration_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampRegistration" ADD CONSTRAINT "CampRegistration_previousSquadId_fkey" FOREIGN KEY ("previousSquadId") REFERENCES "Squad"("id") ON DELETE SET NULL ON UPDATE CASCADE;


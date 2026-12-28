-- CreateTable
CREATE TABLE "PuzzleMiss" (
    "id" TEXT NOT NULL,
    "puzzleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "missedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PuzzleMiss_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PuzzleMiss_userId_idx" ON "PuzzleMiss"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PuzzleMiss_puzzleId_userId_key" ON "PuzzleMiss"("puzzleId", "userId");

-- AddForeignKey
ALTER TABLE "PuzzleMiss" ADD CONSTRAINT "PuzzleMiss_puzzleId_fkey" FOREIGN KEY ("puzzleId") REFERENCES "DailyPuzzle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PuzzleMiss" ADD CONSTRAINT "PuzzleMiss_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

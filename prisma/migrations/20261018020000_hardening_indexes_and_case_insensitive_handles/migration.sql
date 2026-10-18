-- Performance & integrity hardening (no new tables).

-- Hot-path indexes for queries that currently scan:
CREATE INDEX "User_cfHandle_idx" ON "User"("cfHandle");
CREATE INDEX "Submission_platformHandleId_idx" ON "Submission"("platformHandleId");
CREATE INDEX "TaskProgress_taskId_idx" ON "TaskProgress"("taskId");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "CommunitySession_date_idx" ON "CommunitySession"("date");
CREATE INDEX "CommunitySession_instructorId_idx" ON "CommunitySession"("instructorId");

-- Case-insensitive handle uniqueness: the exact-match @@unique([platform, handle])
-- lets "Tourist" and "tourist" be claimed by two accounts. Codeforces handles are
-- case-insensitive, so ownership must be too. Fails loudly if existing rows
-- already collide — clean them up before deploying this migration.
CREATE UNIQUE INDEX "PlatformHandle_platform_lower_handle_key" ON "PlatformHandle"("platform", lower("handle"));

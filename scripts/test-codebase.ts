// scripts/test-codebase.ts
// Comprehensive automated test suite for ICPC AAST Aswan Community Platform.
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import {
  parseCfProblemUrl,
  buildProblemId,
  buildProblemIdFromUrl,
} from "../src/lib/codeforces";
import { loginSchema } from "../src/lib/validations/auth";
import { processSheetProblemSolve } from "../src/lib/xp-engine";
import { Platform, Role, SubmissionVerdict } from "@prisma/client";

interface TestResult {
  suite: string;
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, suite: string, name: string, message?: string) {
  if (condition) {
    results.push({ suite, name, passed: true });
    console.log(`  ✓ [${suite}] ${name}`);
  } else {
    results.push({ suite, name, passed: false, error: message ?? "Assertion failed" });
    console.error(`  ✗ [${suite}] ${name}: ${message ?? "Assertion failed"}`);
  }
}

async function runTests() {
  console.log("\n========================================================");
  console.log("  ICPC AAST Platform — Comprehensive Codebase Test Suite ");
  console.log("========================================================\n");

  // 1. Codeforces URL & Problem ID Parsing Suite
  console.log("Suite 1: Codeforces URL Parser & Identifier Engine");
  {
    const parsed1 = parseCfProblemUrl("https://codeforces.com/problemset/problem/1850/A");
    assert(parsed1?.contestId === 1850 && parsed1?.index === "A", "Codeforces Utils", "Parses problemset URL");

    const parsed2 = parseCfProblemUrl("https://codeforces.com/contest/1915/problem/C");
    assert(parsed2?.contestId === 1915 && parsed2?.index === "C", "Codeforces Utils", "Parses contest URL");

    const parsed3 = parseCfProblemUrl("https://codeforces.com/gym/102951/problem/B");
    assert(parsed3?.contestId === 102951 && parsed3?.index === "B", "Codeforces Utils", "Parses gym URL");

    const invalid = parseCfProblemUrl("https://leetcode.com/problems/two-sum/");
    assert(invalid === null, "Codeforces Utils", "Rejects non-CF URL");

    const pid = buildProblemId(1850, "a");
    assert(pid === "1850A", "Codeforces Utils", "Normalizes problemId to uppercase");

    const pidFromUrl = buildProblemIdFromUrl("https://codeforces.com/problemset/problem/1850/D");
    assert(pidFromUrl === "1850D", "Codeforces Utils", "Builds problemId directly from URL");
  }

  // 2. Auth & Validation Schemas Suite
  console.log("\nSuite 2: Auth Validation & Credentials Security");
  const testHash = await bcrypt.hash("Password123!", 10);
  {
    const validLogin = loginSchema.safeParse({
      username: "trainee1",
      password: "Password123!",
    });
    assert(validLogin.success, "Auth Validation", "Validates proper login credentials");

    const invalidEmail = loginSchema.safeParse({
      username: "not valid",
      password: "Password123!",
    });
    assert(!invalidEmail.success, "Auth Validation", "Rejects malformed username");

    const missingEmail = loginSchema.safeParse({});
    assert(!missingEmail.success, "Auth Validation", "Requires username and password login credentials");

    // Test password hashing and verification
    const passwordMatches = await bcrypt.compare("Password123!", testHash);
    assert(passwordMatches, "Auth Security", "Bcrypt correctly matches valid password hash");

    const wrongPasswordMatches = await bcrypt.compare("WrongPassword", testHash);
    assert(!wrongPasswordMatches, "Auth Security", "Bcrypt rejects incorrect password");
  }

  // 3. Database Layer & Mock Store Suite
  console.log("\nSuite 3: Database Models & In-Memory Store Integration");
  {
    // The mock store must start empty; production data is created through
    // registration, admin CRUD, and the deployment seed command.
    const admin = await prisma.user.findUnique({ where: { email: "admin@icpc-aast.com" } });
    assert(admin === null, "Prisma Store", "Does not contain hardcoded admin users");

    const trainee = await prisma.user.findUnique({ where: { email: "trainee1@icpc-aast.com" } });
    assert(trainee === null, "Prisma Store", "Does not contain hardcoded trainee users");

    // Test squads querying
    const squads = await prisma.squad.findMany();
    assert(squads.length === 0, "Prisma Store", "Does not contain hardcoded squads");

    // Test Dual-Task System Sheets (Global vs Squad)
    const globalSheets = await prisma.sheet.findMany({ where: { visibility: "GLOBAL" }, include: { tasks: true } });
    assert(globalSheets.length === 0, "Prisma Store", "Does not contain hardcoded global sheets");

    const squadSheets = await prisma.sheet.findMany({ where: { visibility: "SQUAD" }, include: { tasks: true } });
    assert(squadSheets.length === 0, "Prisma Store", "Does not contain hardcoded squad sheets");

    // Test creating a new user
    const testEmail = `test_runner_${Date.now()}@icpc-aast.com`;
    const createdUser = await prisma.user.create({
      data: {
        username: `test_runner_${Date.now()}`,
        name: "Test Runner Trainee",
        email: testEmail,
        passwordHash: testHash,
        role: Role.TRAINEE,
      },
    });
    assert(createdUser.id.length > 0 && createdUser.email === testEmail, "Prisma Store", "Creates new user entity");

    // Test task progress upsert
    if (globalSheets[0]?.tasks?.[0]) {
      const targetTask = globalSheets[0].tasks[0];
      const progress = await prisma.taskProgress.upsert({
        where: {
          userId_taskId: {
            userId: createdUser.id,
            taskId: targetTask.id,
          },
        },
        create: {
          userId: createdUser.id,
          taskId: targetTask.id,
          isCompleted: true,
          completedAt: new Date(),
        },
        update: {
          isCompleted: true,
          completedAt: new Date(),
        },
      });
      assert(progress.isCompleted === true, "Prisma Store", "Upserts and tracks task completion progress");

      // Verify task unique query with sheet relation
      const fetchedTask = await prisma.task.findUnique({
        where: { id: targetTask.id },
        include: { sheet: true },
      });
      assert(fetchedTask !== null && (fetchedTask as any).sheet !== null, "Prisma Store", "Task query includes sheet relation");
    }

    // Test platform handles linking and submissions createMany
    // Unique per run: PlatformHandle enforces @@unique([platform, handle]), so a
    // hardcoded handle would make the suite fail on every re-run against a real DB.
    const testHandle = `TouristTest_${Date.now()}`;
    const handleRecord = await prisma.platformHandle.upsert({
      where: {
        userId_platform: {
          userId: createdUser.id,
          platform: Platform.CODEFORCES,
        },
      },
      create: {
        userId: createdUser.id,
        platform: Platform.CODEFORCES,
        handle: testHandle,
        currentRating: 3800,
        maxRating: 3900,
      },
      update: {
        handle: testHandle,
      },
    });
    assert(handleRecord.handle === testHandle, "Prisma Store", "Links Codeforces platform handle");

    // Test submission creation & deduplication
    const batchResult = await prisma.submission.createMany({
      data: [
        {
          userId: createdUser.id,
          platformHandleId: handleRecord.id,
          platform: Platform.CODEFORCES,
          problemId: "1850A",
          problemName: "To My Critics",
          problemUrl: "https://codeforces.com/problemset/problem/1850/A",
          problemRating: 800,
          tags: ["implementation"],
          verdict: SubmissionVerdict.AC,
          solvedAt: new Date(),
        },
        {
          userId: createdUser.id,
          platformHandleId: handleRecord.id,
          platform: Platform.CODEFORCES,
          problemId: "1850B",
          problemName: "Ten Words of Wisdom",
          problemUrl: "https://codeforces.com/problemset/problem/1850/B",
          problemRating: 800,
          tags: ["implementation"],
          verdict: SubmissionVerdict.AC,
          solvedAt: new Date(),
        },
      ],
      skipDuplicates: true,
    });
    assert(batchResult.count === 2, "Prisma Store", "Batch inserts AC submissions");

    // Test finding submissions
    const userSubs = await prisma.submission.findMany({
      where: { userId: createdUser.id, platform: Platform.CODEFORCES },
    });
    assert(userSubs.length === 2, "Prisma Store", "Retrieves tracked submissions for user");

    // Test Scoreboard query aggregation
    const scoreboardUsers = await prisma.user.findMany({
      where: { role: Role.TRAINEE },
      select: {
        id: true,
        name: true,
        squadId: true,
        submissions: {
          where: { solvedAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
          select: { id: true },
        },
        platformHandles: {
          where: { platform: Platform.CODEFORCES },
          select: { handle: true, currentRating: true, maxRating: true },
        },
        _count: { select: { submissions: true } },
      },
    });
    assert(scoreboardUsers.length > 0, "Prisma Store", "Scoreboard query aggregates trainees with counts");
  }

  // 4. XP Engine: sheet-solve idempotency (re-synced solves never re-award)
  console.log("\nSuite 4: XP Engine Sheet Idempotency");
  {
    const uid = `xp_${Date.now()}`;
    const xpUser = await prisma.user.create({
      data: {
        username: uid,
        name: "Idempotency Test Trainee",
        email: `${uid}@icpc-aast.com`,
        passwordHash: testHash,
        role: Role.TRAINEE,
      },
    });

    const solve = {
      userId: xpUser.id,
      sheetId: "sheet_idem_test",
      sheetTitle: "Idempotency Sheet",
      problemId: "1850A",
      problemName: "To My Critics",
      isChallenge: false,
      totalProblemsInSheet: 1,
      currentSolvedCount: 0,
    };

    const first = await processSheetProblemSolve(solve);
    assert(
      first.problemResult !== null && first.completionResult !== null,
      "XP Engine",
      "First solve awards problem + completion XP"
    );

    const second = await processSheetProblemSolve(solve);
    assert(
      second.problemResult === null && second.completionResult === null,
      "XP Engine",
      "Re-sync of the same solve awards nothing again"
    );

    const ledger = await prisma.xpTransaction.findMany({ where: { userId: xpUser.id } });
    assert(ledger.length === 2, "XP Engine", "Ledger holds exactly one row per award");

    const refreshed = await prisma.user.findUnique({
      where: { id: xpUser.id },
      select: { totalXp: true },
    });
    assert(
      refreshed?.totalXp === 10 + 50,
      "XP Engine",
      "totalXp equals exactly one problem + one completion bonus"
    );
  }

  // Summary
  console.log("\n--------------------------------------------------------");
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;
  console.log(`Total tests: ${results.length} | Passed: ${passedCount} | Failed: ${failedCount}`);
  console.log("--------------------------------------------------------\n");

  if (failedCount > 0) {
    console.error(`❌ Test suite failed with ${failedCount} errors.`);
    process.exit(1);
  } else {
    console.log("✅ All codebase tests passed successfully!");
  }
}

runTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});

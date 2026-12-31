// scripts/test-codebase.ts
// Automated test suite for the ICPC AAST Aswan Community Platform.
//
// Suites 1-2 are pure logic and always run. Suites 3-4 write to the real
// database (there is no in-memory store any more), so they only run when
// explicitly opted in with RUN_DB_INTEGRATION=1, and every row they create is
// deleted again afterwards.
//
//   npx tsx scripts/test-codebase.ts                       # logic suites only
//   RUN_DB_INTEGRATION=1 npx tsx scripts/test-codebase.ts  # + database suites

import bcrypt from "bcryptjs";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Platform, Prisma, Role, SubmissionVerdict, type XpType } from "@prisma/client";
import { prisma, storable } from "../src/lib/prisma";
import {
  parseCfProblemUrl,
  buildProblemId,
  buildProblemIdFromUrl,
  buildSignedCfUrl,
  fetchContestStatus,
  fetchProfiles,
  fetchRecentUserStatus,
  CF_REQUEST_SPACING_MS,
} from "../src/lib/codeforces";
import {
  FUNCTION_CEILING_S,
  MAX_HANDLES_PER_RUN,
  SWEEP_BUDGET_MS,
  parseLimit,
  planBatch,
  sweepOrder,
} from "../src/lib/sync-budget";
import { LONGEST_SPACING_MS, turnSpacing } from "../src/lib/codeforces-turns";
import { fetchGroupContestSolves } from "../src/lib/cf-group-sync";
import { activeMention, applyMention, mentionedNames } from "../src/lib/mentions";
import {
  buildVerificationProblemUrl,
  buildVerificationSubmitUrl,
  decodeVerificationChallenge,
  encodeVerificationChallenge,
  matchVerificationSubmission,
} from "../src/lib/handle-verification";
import { authOptions } from "../src/lib/auth";
import { sameSitePath } from "../src/lib/safe-url";
import { COMMUNITY } from "../src/config/community";
import { loginSchema } from "../src/lib/validations/auth";
import {
  answerDailyPuzzle,
  dailyPuzzleXp,
  awardFinishedSheetsTx,
  awardSheetProblemSolveTx,
  moveSheetXpTx,
  executeXpTransaction,
  markSheetTaskTx,
  processSessionAttendanceBatch,
} from "../src/lib/xp-engine";
import { deriveSquadLevel, LEVEL_1, LEVEL_2 } from "../src/lib/squad-level";
import {
  ALL_ROLES,
  accountDeleteBlockReason,
  canHostChampions,
  canManage,
  canTakeAttendance,
  isStaff,
  isTrainee,
  passwordResetBlockReason,
  roleHome,
  settingsHome,
  STAFF_ROLES,
  STAFF_TOOLS,
  toolsFor,
  traineeWhere,
  type StaffTool,
} from "../src/lib/roles";
import { pageEntries } from "../src/lib/pagination";
import {
  MAX_NOTIFICATIONS,
  MAX_READ_KEYS,
  NOTIFICATION_KEY,
  feedWindowStart,
  hideRead,
  mergeNotifications,
  notificationAge,
  notificationHref,
  notificationKey,
  type NotificationItem,
  withReadKey,
} from "../src/lib/notifications";
import { rankTextClass } from "../src/lib/codeforces-data";
import { codeforcesUrlFromDescription, describeSheet, noteFromDescription, parseContestLink } from "../src/lib/sheet-link";
import { taskProblemIndex } from "../src/lib/syncSubmissions";
import { computeAchievementBadges, computeAchievementCatalog, computeSolveStreak } from "../src/lib/achievements";
import {
  bracketOptions,
  championsFormat,
  cutPots,
  defaultSettings,
  drawLeague,
  matchOptions,
  MAX_PLAYERS,
  MIN_PLAYERS,
  seedEntries,
  validSettings,
} from "../src/lib/champions-league";
import {
  afterPeriod,
  drawBracket,
  judgePeriod,
  knockoutRounds,
  leagueTable,
  type TableMatch,
} from "../src/lib/champions-match";
import { freezeFor, judgeDuel, parseProblemList, type DuelJudgeInput, type DuelRulesKey } from "../src/lib/duel-rules";
import { settleDuelSettings } from "../src/lib/duel-settings";
import { communityRank } from "../src/lib/profile-fields";
import { placesByXp } from "../src/lib/standings";
import { duelEnding, eligibleProblems, pickDuelProblems } from "../src/lib/duels";
import { openSessionOfDay, readAttendanceDay } from "../src/lib/attendance-day";
import { newAccountSchema, passwordText } from "../src/lib/validations/auth";
import { groupProgress } from "../src/lib/group-progress";
import { boardXp } from "../src/lib/season";
import { loadTrainingScope, scopeOf } from "../src/lib/training-scope";
import { xpHistoryRow } from "../src/lib/xp-history";
import {
  campReminder,
  campRequestSchema,
  campSettingsSchema,
  checkLevel2,
  isCampOpen,
  NEW_CAMP_SETTINGS,
  parseCampSettings,
  withOpening,
  whatsappNumber,
  type CampSettings,
} from "../src/lib/camp";
import {
  acceptCampRequests,
  CampError,
  dueCampReminder,
  listCampRequests,
  listNotRegistered,
  readCamp,
  rejectCampRequest,
  reopenCampRequest,
  sendCampRequest,
  withdrawCampRequest,
} from "../src/lib/camp-store";
import { joinSync, parseLastSync } from "../src/lib/last-sync";
import { MAX_DAYS_AHEAD, scheduleDays } from "../src/lib/puzzle-schedule";
import tailwindConfig from "../tailwind.config";
import { attendanceRecords } from "../src/lib/attendance-records";
import { FOUNDER_TEXT_CLASS, FOUNDER_TITLE, FOUNDER_USERNAME } from "../src/lib/founder";
import {
  TITLE_COLORS,
  communityTitleFor,
  displayNameClass,
  titleColorClass,
  traineeTitleLabel,
} from "../src/lib/community-title";
import {
  labWeekStart,
  cairoDateString,
  formatServerTime,
  getServerTimeDate,
  getTimeUntilLabMidnight,
  labDayRangeUtc,
  labInputToDate,
  labInputValue,
  labOffsetHours,
  labOffsetLabel,
  isCalendarDate,
} from "../src/lib/server-time";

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

function skip(name: string, reason: string) {
  console.log(`  - [Prisma] ${name} (skipped: ${reason})`);
}

// Users created by the database suites, removed in `shutdown`.
const createdUserIds: string[] = [];

async function runLogicSuites() {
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

    const link = (url: string) => JSON.stringify(parseContestLink(url));
    const contest = (contestId: number, path: string, inGroup: boolean) =>
      JSON.stringify({ contestId, page: `https://codeforces.com/${path}`, inGroup });
    assert(
      link(" https://codeforces.com/contest/1915 ") === contest(1915, "contest/1915", false) &&
        link("https://codeforces.com/gym/102951/problem/B") === contest(102951, "gym/102951", false) &&
        link("https://www.codeforces.com/group/MWSDmqGsZm/contest/219158/") ===
          contest(219158, "group/MWSDmqGsZm/contest/219158", true),
      "Codeforces Utils",
      "A sheet takes the link of a public contest, a gym or a group contest"
    );
    assert(
      [
        "https://example.com/contest/1915",
        "https://codeforces.com.example.com/contest/1915",
        "https://codeforces.com/group/MWSDmqGsZm/contests",
        "https://codeforces.com/profile/tourist",
        "https://codeforces.com/contest/19x",
      ].every((url) => parseContestLink(url) === null),
      "Codeforces Utils",
      "Any other address is refused, so no sheet is made without problems"
    );
    // The problems of a public contest are ticked from the trainee's own submissions, so the
    // address the import writes has to lead to the same id.
    assert(
      buildProblemIdFromUrl(`${parseContestLink("https://codeforces.com/contest/1915")?.page}/problem/C`) === "1915C" &&
        buildProblemIdFromUrl(`${parseContestLink("https://codeforces.com/gym/102951")?.page}/problem/B`) === "102951B",
      "Codeforces Utils",
      "An imported public problem is found again among a trainee's solves"
    );
    const noted = describeSheet("Read https://codeforces.com/blog/entry/1 first", "https://codeforces.com/gym/102951");
    assert(
      codeforcesUrlFromDescription(noted) === "https://codeforces.com/gym/102951" &&
        noteFromDescription(noted) === "Read https://codeforces.com/blog/entry/1 first" &&
        describeSheet(" ", "https://codeforces.com/contest/4") === "Codeforces Sheet: https://codeforces.com/contest/4" &&
        noteFromDescription("Codeforces Sheet: https://codeforces.com/contest/4") === "" &&
        describeSheet("", "") === "",
      "Codeforces Utils",
      "Editing a sheet reads back the note and the link it was saved with"
    );
    assert(
      taskProblemIndex("https://codeforces.com/group/MWSDmqGsZm/contest/219158/problem/B2", 219158) === "B2" &&
        taskProblemIndex("https://codeforces.com/group/MWSDmqGsZm/contest/219158/problem/B2", 219432) === null,
      "Codeforces Utils",
      "After a sheet moves to another group contest, solving its B does not tick the old B"
    );
  }

  // 2. Auth & Validation Schemas Suite
  console.log("\nSuite 2: Auth Validation & Credentials Security");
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

    const validHash = await bcrypt.hash("Password123!", 10);
    const passwordMatches = await bcrypt.compare("Password123!", validHash);
    assert(passwordMatches, "Auth Security", "Bcrypt correctly matches valid password hash");

    const wrongPasswordMatches = await bcrypt.compare("WrongPassword", validHash);
    assert(!wrongPasswordMatches, "Auth Security", "Bcrypt rejects incorrect password");
  }

  // 3. Signed Codeforces request suite — the scheme that unlocks private group
  //    contests, so its shape is pinned here instead of against a live key.
  console.log("\nSuite 2b: Signed Codeforces Request Builder");
  {
    const prevKey = process.env.CODEFORCES_API_KEY;
    const prevSecret = process.env.CODEFORCES_API_SECRET;
    process.env.CODEFORCES_API_KEY = "test-key";
    process.env.CODEFORCES_API_SECRET = "test-secret";
    try {
      const params = new URL(
        buildSignedCfUrl("contest.status", { contestId: 1100, from: 1, count: 5 })
      ).searchParams;
      const names = [...params.keys()];

      assert(
        names.slice(0, -1).join(",") === "apiKey,contestId,count,from,time",
        "CF Signing",
        "Sorts every signed parameter lexicographically by name"
      );
      assert(
        /^[^=]{6}[0-9a-f]{128}$/.test(params.get("apiSig") ?? ""),
        "CF Signing",
        "apiSig is a 6-char random prefix plus a 128-char SHA-512 hex digest"
      );
      assert(
        params.get("contestId") === "1100" && params.get("apiKey") === "test-key",
        "CF Signing",
        "Keeps method parameters and the api key unencoded in the query"
      );
    } finally {
      if (prevKey === undefined) delete process.env.CODEFORCES_API_KEY;
      else process.env.CODEFORCES_API_KEY = prevKey;
      if (prevSecret === undefined) delete process.env.CODEFORCES_API_SECRET;
      else process.env.CODEFORCES_API_SECRET = prevSecret;
    }

    delete process.env.CODEFORCES_API_KEY;
    let threw = false;
    try {
      buildSignedCfUrl("contest.status", { contestId: 1 });
    } catch {
      threw = true;
    }
    assert(threw, "CF Signing", "Throws instead of sending an unsigned request when no key is set");
  }

  // 2c. Squad level derivation — a trainee only sees (and earns XP on) the sheets
  //     of their squad's derived level, so a name the parser misreads silently
  //     unassigns the whole cohort.
  console.log("\nSuite 2c: Squad Level Derivation");
  {
    assert(deriveSquadLevel("L1 sat") === LEVEL_1, "Squad Level", "Reads the L1 short marker");
    assert(deriveSquadLevel("L2 thur") === LEVEL_2, "Squad Level", "Reads the L2 short marker");
    assert(deriveSquadLevel("Level 1") === LEVEL_1, "Squad Level", "Reads the spelled-out level");
    assert(deriveSquadLevel("level2") === LEVEL_2, "Squad Level", "Reads level without a space");
    assert(deriveSquadLevel("Lvl 1 Saturday (2)") === LEVEL_1, "Squad Level", "Reads the Lvl spelling");
    assert(deriveSquadLevel("Lvl 2 Thurusday") === LEVEL_2, "Squad Level", "Reads Lvl 2 as advanced");
    assert(deriveSquadLevel("Intermediate") === LEVEL_1, "Squad Level", "Reads the Intermediate label");
    assert(deriveSquadLevel("Advanced") === LEVEL_2, "Squad Level", "Reads the Advanced label");
    assert(
      deriveSquadLevel("Lvl 1 Saturday (2)") !== LEVEL_2,
      "Squad Level",
      "Ignores the duplicate-name disambiguator"
    );
    assert(deriveSquadLevel("Group (2)") === null, "Squad Level", "A bare digit is not a level marker");
    assert(deriveSquadLevel("Saturday crew") === null, "Squad Level", "Unmarked names derive no level");
    assert(deriveSquadLevel(null) === null, "Squad Level", "Missing squad name derives no level");
  }

  // 2d. Group-contest paging. `contest.status` answers newest-first, so paging that
  //     stops early drops the OLDEST submissions of a round — the solves trainees
  //     made while it was still running. Nothing may stop early without saying so.
  console.log("\nSuite 2d: Group Contest Paging");
  {
    process.env.CODEFORCES_API_KEY = "test-key";
    process.env.CODEFORCES_API_SECRET = "test-secret";
    const realSetTimeout = global.setTimeout;
    const realFetch = global.fetch;
    // The client waits 1.5s between pages for Codeforces' sake; a test proving the
    // paging contract does not have to pay that.
    global.setTimeout = ((fn: () => void) => realSetTimeout(fn, 0)) as typeof setTimeout;

    const rows = (count: number, withTeam: boolean) =>
      Array.from({ length: count }, (_, i) => ({
        id: 1000 + i,
        verdict: "OK",
        problem: { index: "A", contestId: 42, name: "Problem" },
        author: { handle: `user${i}`, ...(withTeam && i === 0 ? { members: [{ handle: "Teammate" }] } : {}) },
      }));

    try {
      let pageSizes: number[] = [];
      const requested: string[] = [];
      global.fetch = (async (url: string) => {
        const index = requested.length;
        requested.push(String(url));
        return {
          ok: true,
          json: async () => ({ status: "OK", result: rows(pageSizes[index] ?? 0, index === 0) }),
        };
      }) as typeof fetch;

      pageSizes = [500, 500, 7];
      const paged = await fetchContestStatus(42, 5);
      assert(
        paged.submissions.length === 1007,
        "CF Paging",
        "Keeps paging past a full page until the list runs out"
      );
      assert(paged.truncatedAfter === null, "CF Paging", "A short page is the real end, not a truncation");
      assert(
        requested.some((u) => u.includes("from=1001")),
        "CF Paging",
        "Requests another page whenever the last one came back full"
      );

      pageSizes = [500, 500, 500];
      requested.length = 0;
      const capped = await fetchContestStatus(42, 3);
      assert(capped.submissions.length === 1500, "CF Paging", "Stops at the page cap, not before");
      assert(capped.truncatedAfter === 1500, "CF Paging", "Reports what it read when the cap stopped it");
      assert(requested.length === 3, "CF Paging", "Makes exactly the capped number of requests");

      pageSizes = [3];
      requested.length = 0;
      const warm = await fetchGroupContestSolves(777);
      const requestsAfterWarm = requested.length;
      const again = await fetchGroupContestSolves(777);
      assert(warm.solves.get("user1")?.has("A") === true, "Group Solves", "Credits an accepted index to its handle");
      assert(
        warm.solves.get("teammate")?.has("A") === true,
        "Group Solves",
        "Credits every member of a team party"
      );
      assert(again.solves === warm.solves, "Group Cache", "A warmed contest is read from the cache");
      assert(
        requested.length === requestsAfterWarm,
        "Group Cache",
        "The second trainee on the same sheet costs no request"
      );
    } finally {
      global.setTimeout = realSetTimeout;
      global.fetch = realFetch;
    }
  }

  // 2d-bis. What Codeforces answers after a rename, for a name it does not know, and when asked too fast.
  console.log("\nSuite 2d-bis: Codeforces Names & Turns");
  {
    const realSetTimeout = global.setTimeout;
    const realFetch = global.fetch;
    global.setTimeout = ((fn: () => void) => realSetTimeout(fn, 0)) as typeof setTimeout;
    const refused = (comment: string) => ({ ok: false, status: 400, json: async () => ({ status: "FAILED", comment }) });
    const answered = (result: unknown) => ({ ok: true, status: 200, json: async () => ({ status: "OK", result }) });
    const members = ["anna", "NewName", "boris"];
    try {
      // The behaviour of codeforces.com itself: user.info follows a rename, user.status does not,
      // and one unknown name refuses the whole list.
      global.fetch = (async (input: string) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("user.info")) {
          const asked = (url.searchParams.get("handles") ?? "").split(";");
          const current = asked.map((h) => (h === "OldName" ? "NewName" : h));
          const unknown = current.find((h) => !members.includes(h));
          return unknown
            ? refused(`handles: User with handle ${unknown} not found`)
            : answered(current.map((handle) => ({ handle, rating: 1200 })));
        }
        const handle = url.searchParams.get("handle") ?? "";
        return members.includes(handle)
          ? answered([{ id: 7, creationTimeSeconds: 1, problem: { index: "A", name: "P", tags: [] }, author: { handle } }])
          : refused(`handle: User with handle ${handle} not found`);
      }) as typeof fetch;

      const renamed = await fetchRecentUserStatus("OldName", 5);
      assert(renamed.length === 1, "CF Names", "A member who renamed on Codeforces is still read, under the new name");
      const nobody = await fetchRecentUserStatus("gone", 5).catch((err: Error) => err.message);
      assert(/gone not found/.test(String(nobody)), "CF Names", "A name Codeforces does not know stays an error");

      const profiles = await fetchProfiles(["anna", "gone", "OldName", "boris"]);
      assert(
        profiles.size === 3 && !profiles.has("gone"),
        "CF Names",
        "One unknown name does not cost the rest of the list its ratings"
      );
      assert(profiles.get("OldName")?.handle === "NewName", "CF Names", "A profile answers to the name it was asked by");

      let requests = 0;
      const tooFast = refused("Call limit exceeded");
      global.fetch = (async () => (++requests < 4 ? tooFast : answered([]))) as unknown as typeof fetch;
      await fetchRecentUserStatus("anna", 5);
      assert(requests === 4, "CF Turns", "A request that came too soon waits for its turn instead of failing");

      requests = 0;
      global.fetch = (async () => {
        requests++;
        return { ok: false, status: 503, json: async () => null };
      }) as unknown as typeof fetch;
      const down = await fetchRecentUserStatus("anna", 5).then(() => false, () => true);
      assert(down && requests === 2, "CF Turns", "A Codeforces that is down is asked once more and then reported");
    } finally {
      global.setTimeout = realSetTimeout;
      global.fetch = realFetch;
    }
  }

  // 2d-ii. Who gets in, and what leaves the server.
  console.log("\nSuite 2d-ii: Sessions, Redirects & Secrets");
  {
    const home = "https://site.test";
    const elsewhere = ["/\t/evil.com", "/\n/evil.com", "//evil.com", "/\\evil.com", "/.//evil.com", "https://evil.com", "javascript:alert(1)", null];
    assert(
      elsewhere.every((value) => sameSitePath(value, home) === null),
      "Login",
      "A login link can never send a member to another site"
    );
    assert(
      sameSitePath("/admin?tab=xp#top", home) === "/admin?tab=xp#top",
      "Login",
      "A login link still leads back to the page that asked for it"
    );

    // The row is stubbed: `hash` stands for whatever password the account has now.
    const users = prisma.user as unknown as { findUnique: unknown };
    const realFindUnique = users.findUnique;
    let hash = "first";
    let reachable = true;
    const read = async () => {
      if (!reachable) throw new Error("no database");
      return { username: "omar", role: Role.TRAINEE, squadId: null, titleColor: null, passwordHash: hash };
    };
    Object.defineProperty(prisma, "user", { value: { findUnique: read }, configurable: true, writable: true });
    try {
      const jwt = authOptions.callbacks!.jwt as unknown as (input: { token: Record<string, unknown> }) => Promise<Record<string, unknown>>;
      const session = async (token: Record<string, unknown>) => jwt({ token: { ...token } }).then((next) => next, () => null);
      const open = await session({ id: "stamp-test" });
      assert(Boolean(open?.passwordStamp), "Sessions", "A session from before password stamps stays signed in and gets one");
      hash = "second";
      reachable = false;
      assert((await session({ ...open!, passwordStamp: "other" })) !== null, "Sessions", "A database that does not answer signs nobody out");
      reachable = true;
      const renewed = await session({ id: "stamp-test-2" });
      assert((await session(renewed!)) !== null, "Sessions", "A session opened with the current password goes on");
      hash = "third";
      assert(
        (await session({ ...renewed!, id: "stamp-test-3" })) === null,
        "Sessions",
        "A new password ends the sessions opened with the old one"
      );
    } finally {
      Object.defineProperty(prisma, "user", { value: { ...users, findUnique: realFindUnique }, configurable: true, writable: true });
    }

    const routes = readdirSync(join(process.cwd(), "src/app/api"), { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith("route.ts"))
      .map((file) => ({ file, source: readFileSync(join(process.cwd(), "src/app/api", file), "utf8") }));
    const leaking = routes.filter(({ source }) => /error: \(?error\??\.message|error instanceof Error \? error\.message/.test(source));
    assert(leaking.length === 0, "API Errors", `No route answers with the text of an unexpected error (${leaking.map((r) => r.file).join(", ") || "none"})`);
    const handles = routes.find(({ file }) => file === join("handles", "route.ts"))!.source;
    assert(!/function POST/.test(handles), "CF Names", "A Codeforces name is linked only by proving it");
    const paidByHand = [join("users", "[userId]", "xp", "route.ts"), join("tasks", "[taskId]", "progress", "route.ts")];
    assert(
      paidByHand.every((name) =>
        /=== session\.user\.id\) \{\s*return NextResponse\.json\([^;]*status: 403/.test(routes.find(({ file }) => file === name)!.source)
      ),
      "Staff XP",
      "Nobody adjusts their own XP or ticks their own sheet"
    );
  }

  // 2e. Attendance chunking — prisma.$transaction stubbed, nothing is written.
  console.log("\nSuite 2e: Attendance Chunking & Conflict Retry");
  {
    const realTransaction = prisma.$transaction.bind(prisma);
    const conflict = () =>
      new Prisma.PrismaClientKnownRequestError(
        "Transaction failed due to a write conflict or a deadlock.",
        { code: "P2034", clientVersion: "5.22.0" }
      );

    let mode:
      | "ok"
      | "retry-then-ok"
      | "first-chunk-fails"
      | "always-conflict"
      | "insert-race-then-ok" = "ok";
    let attemptsForCurrentChunk = 0;
    let totalAttempts = 0;
    let rowsWrittenInCurrentTransaction = 0;
    let statementsInCurrentTransaction = 0;
    const chunkSizes: number[] = [];
    const statementCounts: number[] = [];

    const uniqueViolation = () =>
      new Prisma.PrismaClientKnownRequestError(
        "Unique constraint failed on the fields: (`sessionId`,`userId`)",
        { code: "P2002", clientVersion: "5.22.0" }
      );

    const hit = () => {
      statementsInCurrentTransaction += 1;
    };
    const fakeTx = {
      attendance: {
        findMany: async () => {
          hit();
          return [];
        },
        createMany: async ({ data }: any) => {
          hit();
          if (mode === "insert-race-then-ok" && attemptsForCurrentChunk === 1) throw uniqueViolation();
          rowsWrittenInCurrentTransaction += data.length;
          return { count: data.length };
        },
        updateMany: async () => {
          hit();
          return { count: 0 };
        },
      },
      xpTransaction: {
        createMany: async ({ data }: any) => {
          hit();
          return { count: data.length };
        },
      },
      user: {
        updateMany: async () => {
          hit();
          return { count: 0 };
        },
      },
    };

    const startChunk = () => {
      attemptsForCurrentChunk = 0;
      totalAttempts = 0;
      chunkSizes.length = 0;
      statementCounts.length = 0;
    };

    try {
      prisma.$transaction = (async (fn: any) => {
        attemptsForCurrentChunk += 1;
        totalAttempts += 1;
        if (mode === "always-conflict") throw conflict();
        if (mode === "first-chunk-fails" && totalAttempts <= 3) throw conflict();
        if (mode === "retry-then-ok" && attemptsForCurrentChunk < 3) throw conflict();
        rowsWrittenInCurrentTransaction = 0;
        statementsInCurrentTransaction = 0;
        const rows = await fn(fakeTx);
        chunkSizes.push(rowsWrittenInCurrentTransaction);
        statementCounts.push(statementsInCurrentTransaction);
        return rows;
      }) as unknown as typeof prisma.$transaction;

      const save = (count: number) =>
        processSessionAttendanceBatch({
          sessionId: "sess_stub",
          sessionTitle: "Stub session",
          records: Array.from({ length: count }, (_, index) => ({
            userId: `u${index}`,
            present: true,
          })),
        });

      mode = "ok";
      startChunk();
      const sixty = await save(60);
      assert(
        sixty.saved.length === 60 && sixty.failed.length === 0,
        "Attendance Chunks",
        "Reports every record of a 60-trainee save"
      );
      assert(
        chunkSizes.join(",") === "25,25,10",
        "Attendance Chunks",
        "Writes in chunks of 25 instead of one class-wide transaction"
      );
      assert(
        statementCounts.join(",") === "4,4,4",
        "Attendance Chunks",
        "A full chunk is 4 batched statements, not ~100 round trips — Prisma kills a transaction at its 5s default"
      );

      mode = "insert-race-then-ok";
      startChunk();
      const raced = await save(1);
      assert(
        raced.saved.length === 1 &&
          raced.failed.length === 0 &&
          attemptsForCurrentChunk === 2,
        "Attendance Chunks",
        "Losing an insert to a concurrent save re-runs the chunk instead of losing it"
      );

      mode = "retry-then-ok";
      startChunk();
      const retried = await save(1);
      assert(
        retried.saved.length === 1 &&
          retried.failed.length === 0 &&
          attemptsForCurrentChunk === 3,
        "Attendance Chunks",
        "Re-runs a chunk that hit a write conflict instead of losing it"
      );

      mode = "first-chunk-fails";
      startChunk();
      const partial = await save(26);
      assert(
        partial.failed.length === 25 &&
          partial.saved.length === 1 &&
          partial.failed.every((record) => record.error === "Please save again."),
        "Attendance Chunks",
        "A conflict costs one chunk, not the whole class"
      );

      mode = "always-conflict";
      startChunk();
      const lost = await save(5);
      assert(
        lost.saved.length === 0 && lost.failed.length === 5 && attemptsForCurrentChunk === 3,
        "Attendance Chunks",
        "Gives up after three attempts and names every unrecorded trainee"
      );
    } finally {
      prisma.$transaction = realTransaction;
    }
  }

  // 2e-bis. Taking an attendance back from a trainee who has less XP than it paid.
  {
    const realTransaction = prisma.$transaction;
    let balance = 10;
    const ledger: number[] = [];
    const tx = {
      attendance: {
        findMany: async () => [{ userId: "u1", present: true }],
        updateMany: async () => ({ count: 1 }),
      },
      user: {
        update: async ({ data }: any) => {
          balance = typeof data.totalXp === "number" ? data.totalXp : balance + data.totalXp.increment;
          return { id: "u1", totalXp: balance };
        },
      },
      xpTransaction: {
        create: async ({ data }: any) => {
          ledger.push(data.amount);
          return data;
        },
      },
    };
    prisma.$transaction = (async (fn: any) => fn(tx)) as unknown as typeof prisma.$transaction;
    try {
      const { saved } = await processSessionAttendanceBatch({
        sessionId: "sess_stub",
        sessionTitle: "Stub session",
        records: [{ userId: "u1", present: false }],
        isBootcamp: false,
      });
      assert(
        balance === 0 && ledger.length === 1 && ledger[0] === -10 && saved[0].delta === -10,
        "Attendance Ledger",
        `A reversal records what it really took, so the ledger still sums to the balance (got ${ledger} for a balance of 10)`
      );
    } finally {
      prisma.$transaction = realTransaction;
    }
  }

  {
    const [ticks, saved] = [new Set(["came", "stays"]), new Set(["stays", "left"])];
    const sent = attendanceRecords(["came", "stays", "left", "never"], (id) => ticks.has(id), (id) => saved.has(id));
    assert(
      JSON.stringify(sent) ===
        JSON.stringify([{ userId: "came", present: true }, { userId: "stays" }, { userId: "left", present: false }, { userId: "never" }]),
      "Attendance Records",
      "A save says who came or left on this list, and only names the others"
    );
  }

  // 2e-ter. The author of an announcement is matched by text, and only a username is unique.
  {
    const { GET } = await import("../src/app/api/announcements/route");
    const realAnnouncements = prisma.announcement.findMany;
    const realUsers = prisma.user.findMany;
    const profile = { communityTitle: null, titleColor: null, cfRating: null };
    prisma.announcement.findMany = (async () => [{ id: "a1", author: "boss", content: "hi" }]) as never;
    prisma.user.findMany = (async () => [
      { ...profile, username: "boss", name: "The Boss" },
      { ...profile, username: "newcomer", name: "Boss" },
    ]) as never;
    try {
      const { announcements } = await (await GET()).json();
      assert(
        announcements[0].authorProfile.username === "boss",
        "Announcements",
        "Nobody becomes the author of a post by taking the author's username as a display name"
      );
    } finally {
      prisma.announcement.findMany = realAnnouncements;
      prisma.user.findMany = realUsers;
    }
  }

  // 2f. The 200-handle dry run: walk the sync budget on paper, no requests, no rows.
  console.log("\nSuite 2f: Solve-Sync Budget at 200 Handles");
  {
    const routeSource = readFileSync(
      join(process.cwd(), "src/app/api/cron/fetch-solves/route.ts"),
      "utf8"
    );
    const declaredCeiling = Number(routeSource.match(/export const maxDuration = (\d+)/)?.[1]);
    assert(
      declaredCeiling === FUNCTION_CEILING_S,
      "Sync Budget",
      `The route's literal ceiling and the budget module agree (route ${declaredCeiling}, module ${FUNCTION_CEILING_S})`
    );
    assert(
      MAX_HANDLES_PER_RUN === 96,
      "Sync Budget",
      `One run claims ${MAX_HANDLES_PER_RUN} handles inside the ${SWEEP_BUDGET_MS / 1000}s sweep window`
    );
    const nightlyRuns = (
      JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8")) as { crons: { path: string }[] }
    ).crons.filter((c) => c.path === "/api/cron/fetch-solves").length;
    assert(
      250 * (CF_REQUEST_SPACING_MS + 500) <= nightlyRuns * SWEEP_BUDGET_MS,
      "Sync Budget",
      `${nightlyRuns} runs a night reach 250 handles even when each one costs a Codeforces request`
    );

    assert(parseLimit(null) === MAX_HANDLES_PER_RUN, "Sync Limit", "No limit means the full batch");
    assert(parseLimit("40") === 40, "Sync Limit", "A whole-number limit is honoured");
    assert(
      [0, -5, 1.5, MAX_HANDLES_PER_RUN + 1, 999, NaN].every((v) => parseLimit(String(v)) === null),
      "Sync Limit",
      "Anything outside 1..batch size is refused instead of becoming a full run"
    );
    assert(parseLimit("abc") === null, "Sync Limit", "A non-number is refused");

    const full = planBatch(MAX_HANDLES_PER_RUN);
    assert(
      full.freshShare === 72 && full.staleShare === 24,
      "Sync Split",
      "A full batch keeps 72 fresh / 24 reserved for already-synced handles"
    );
    assert(
      planBatch(8).staleShare > 0,
      "Sync Split",
      "Even the smallest manual batch reserves room for existing handles"
    );

    const queue = sweepOrder(
      Array.from({ length: 200 }, (_, i) => `new${i}`),
      Array.from({ length: 200 }, (_, i) => `old${i}`)
    );
    assert(
      queue.length === 400 && queue.slice(0, 80).filter((h) => h.startsWith("old")).length === 20,
      "Sync Split",
      "A run the clock cuts short has still served both cohorts, one old handle for every three new"
    );
    assert(
      sweepOrder(["a", "b"], []).join() === "a,b" && sweepOrder([], ["c", "d"]).join() === "c,d",
      "Sync Split",
      "One cohort alone keeps its own order"
    );

    // Live matches share one Codeforces allowance.
    const duelTurn = { least: 8_000, reads: 2, players: 2 };
    assert(turnSpacing(duelTurn, 2) === 8_000, "Codeforces Turns", "A lone duel is read every 8 seconds");
    assert(
      [3, 5, 10, 20].every((duels) => (duels * 2) / (turnSpacing(duelTurn, duels * 2) / 1000) <= 0.5),
      "Codeforces Turns",
      "Up to 20 duels at once stay inside one request every two seconds"
    );
    assert(
      turnSpacing({ least: 5_000, reads: 6, players: 30 }, 30) === 12_000 &&
        turnSpacing({ least: 5_000, reads: 6, players: 6 }, 6) === 12_000,
      "Codeforces Turns",
      "A team duel spaces its readings by the handles it asks about"
    );
    assert(turnSpacing(duelTurn, 1000) === LONGEST_SPACING_MS, "Codeforces Turns", "No match waits without end");

    // Simulate the "Sync all" loop the admin button runs: it must terminate on a
    // roster of any size, including one bigger than the batch it asks for.
    const walkRoster = (rosterSize: number, batch: number) => {
      let queue = rosterSize;
      let claimed = 0;
      let batches = 0;
      while (batches < 40) {
        const want = Math.min(batch, queue);
        queue -= want;
        claimed += want;
        batches++;
        if (want < batch) break; // the stop rule the component uses
      }
      return { batches, claimed };
    };
    assert(
      walkRoster(200, 40).batches === 6 && walkRoster(200, 40).claimed === 200,
      "Sync All Loop",
      "Six batches of forty walk a 200-handle roster and then stop"
    );
    assert(
      walkRoster(0, 40).batches === 1 && walkRoster(0, 40).claimed === 0,
      "Sync All Loop",
      "An empty backlog stops after one batch instead of looping"
    );
    assert(
      walkRoster(1000, 40).batches === 26 && walkRoster(1000, 40).claimed === 1000,
      "Sync All Loop",
      "A thousand handles stops on its own short batch, not on the hard stop"
    );

    // The Codeforces page list under the standings table.
    assert(
      JSON.stringify(pageEntries(1, 7)) === JSON.stringify([1, 2, "gap", 7]),
      "Standings Pager",
      "From page 1 the pager shows its neighbour, then jumps to the last"
    );
    assert(
      JSON.stringify(pageEntries(4, 7)) === JSON.stringify([1, "gap", 3, 4, 5, "gap", 7]),
      "Standings Pager",
      "A middle page keeps both ends and gaps the runs it skips"
    );
    assert(
      JSON.stringify(pageEntries(2, 3)) === JSON.stringify([1, 2, 3]),
      "Standings Pager",
      "A short run lists every page once, with no gap"
    );
    assert(
      JSON.stringify(pageEntries(1, 1)) === JSON.stringify([1]),
      "Standings Pager",
      "One page of results draws no pager at all"
    );
    assert(
      JSON.stringify(pageEntries(326, 652)) === JSON.stringify([1, "gap", 325, 326, 327, "gap", 652]),
      "Standings Pager",
      "A 200-trainee board of 652 pages still fits in seven slots"
    );

    // The role word beside a username, and the colour it and the name carry,
    // both read from community-title.ts.
    assert(
      communityTitleFor("3bdelbary", null) === FOUNDER_TITLE &&
        communityTitleFor("3bdelbary", "V-lead") === FOUNDER_TITLE &&
        communityTitleFor("Moh", " Media member ") === "Media member" &&
        communityTitleFor("Moh", "   ") === "" &&
        communityTitleFor("Moh", null) === "",
      "Community Title",
      "The founder is always Headquarters; a blank or absent role gives the name no separator"
    );
    assert(
      traineeTitleLabel("Lvl 2 Thurusday", "Level 2") === "Trainee: Lvl 2 Thurusday · Level 2" &&
        traineeTitleLabel("Unassigned", null) === "Trainee: Unassigned",
      "Community Title",
      "A trainee's position is his squad, and no level marker adds nothing"
    );
    assert(
      titleColorClass("gold") === TITLE_COLORS.gold.text &&
        titleColorClass("#0ea5e9") === null &&
        titleColorClass(null) === null,
      "Community Title",
      "Only a stored palette key paints anything — a raw colour never reaches the DOM"
    );
    assert(
      !readFileSync(
        join(process.cwd(), "src/app/api/users/me/profile/route.ts"),
        "utf8"
      ).includes("communityTitle"),
      "Community Title",
      "The self-service profile route cannot write a community role at all"
    );
    assert(
      displayNameClass("3bdelbary", 1270) === FOUNDER_TEXT_CLASS &&
        displayNameClass("Moh", 1410) === rankTextClass(1410) &&
        displayNameClass("aboali21", null) === rankTextClass(0),
      "Community Title",
      "The standings colour names exactly the way the profile colours them"
    );

    // Another community runs its own copy by editing one file, so no page, route or
    // component may write this community's name, links or founder by hand.
    const handWritten = readdirSync(join(process.cwd(), "src"), { recursive: true })
      .map(String)
      .filter((file) => /\.tsx?$/.test(file) && !file.endsWith("config/community.ts") && !file.endsWith("AswanEmblem.tsx"))
      .filter((file) =>
        /ICPC AAST|AASTMT|discord\.gg|"3bdelbary"/.test(
          readFileSync(join(process.cwd(), "src", file), "utf8")
        )
      );
    assert(
      handWritten.length === 0,
      "Community Config",
      `The community's name and links live only in src/config/community.ts${handWritten.length ? ` (found in ${handWritten.join(", ")})` : ""}`
    );
    assert(
      /founderUsername\.toLowerCase\(\)/.test(
        readFileSync(join(process.cwd(), "src/app/api/auth/register/route.ts"), "utf8")
      ),
      "Community Config",
      "Nobody can register the founder's username and pick up its powers"
    );
    const { logo, winterLogo, shareImage, iconPng, iconSvg } = COMMUNITY;
    const lostPictures = [logo, winterLogo, shareImage, iconPng, iconSvg].filter(
      (path) => path && !existsSync(join(process.cwd(), "public", path))
    );
    assert(
      lostPictures.length === 0,
      "Community Config",
      `Every picture named in src/config/community.ts is in public/${lostPictures.length ? ` (missing ${lostPictures.join(", ")})` : ""}`
    );

    assert(
      new URL(COMMUNITY.address).origin === COMMUNITY.address && COMMUNITY.address.startsWith("https://"),
      "Community Config",
      "The site's address is a whole https address with nothing after it"
    );

    // One definition of "trains here", used by the standings, attendance, XP and
    // the group rosters alike.
    assert(
      isTrainee({ role: "TRAINEE", squadId: null }) &&
        isTrainee({ role: "ADMIN", squadId: "squad-1" }) &&
        !isTrainee({ role: "ADMIN", squadId: null }) &&
        !isTrainee({ role: "OPERATION", squadId: null }) &&
        !isTrainee(null),
      "Trainee Population",
      "A staff account the owner put in a training group is a trainee too"
    );
    assert(
      isStaff("ADMIN") &&
        isStaff("OPERATION") &&
        isStaff("TRAINING") &&
        isStaff("SCIENTIFIC") &&
        !isStaff("TRAINEE") &&
        !isStaff(null),
      "Trainee Population",
      "Training in a group never grants staff powers — only the role does"
    );
    assert(
      JSON.stringify(traineeWhere()) ===
        JSON.stringify({ OR: [{ role: "TRAINEE" }, { squadId: { not: null } }] }),
      "Trainee Population",
      "The Prisma where is the same rule the in-memory filter applies"
    );
    // Every account has a my-dashboard, so re-narrowing the guard to TRAINEE
    // would bounce staff off a page they are now expected to see.
    const traineeGuard = readFileSync(
      join(process.cwd(), "src/middleware.ts"),
      "utf8"
    )
      .split("\n")
      .find((line) => line.includes('"/trainee":'));
    assert(
      !!traineeGuard && traineeGuard.includes("ALL_ROLES"),
      "Trainee Population",
      "The route guard lets every role open the my-dashboard"
    );

    const guardSource = readFileSync(join(process.cwd(), "src/middleware.ts"), "utf8");
    assert(
      guardSource.includes('"/champions": ALL_ROLES') &&
        guardSource.includes('"/champions/:path*"'),
      "Champions League",
      "The tab is guarded for signed-in accounts and open to every role"
    );
    // The host picks any size, so every league the form offers is drawn and checked.
    const sizes = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => MIN_PLAYERS + i);
    const badDraws = new Set<string>();
    for (const size of sizes) {
      const ids = Array.from({ length: size }, (_, i) => `p${i}`);
      for (const matchesEach of matchOptions(size)) {
        const f = championsFormat({ ...defaultSettings(size), matchesEach });
        const potOf = (id: string) => Math.floor(ids.indexOf(id) / f.potSize);
        const bad = (why: string) => badDraws.add(`${size}/${matchesEach}: ${why}`);
        for (let round = 0; round < 8; round++) {
          const fixtures = drawLeague(f, ids, Math.random);
          if (fixtures.length !== (size * matchesEach) / 2 || fixtures.length !== f.totalMatches) bad("match count");
          const key = (m: { home: string; away: string }) =>
            f.kind === "all-twice" ? `${m.home}-${m.away}` : [m.home, m.away].sort().join();
          if (new Set(fixtures.map(key)).size !== fixtures.length) bad("rematch");
          for (const id of ids) {
            const mine = fixtures.filter((m) => m.home === id || m.away === id);
            const home = mine.filter((m) => m.home === id).length;
            if (mine.length !== matchesEach) bad("matches each");
            if (new Set(mine.map((m) => m.matchday)).size !== matchesEach) bad("two matches in a matchday");
            if (Math.abs(home * 2 - matchesEach) > 1) bad("home and away");
            if (f.kind !== "pots") continue;
            for (let pot = 0; pot < f.pots; pot++) {
              const at = mine.filter((m) => m.home === id && potOf(m.away) === pot).length;
              const to = mine.filter((m) => m.away === id && potOf(m.home) === pot).length;
              if (at !== 1 || to !== 1) bad("pot opponents");
            }
          }
        }
      }
    }
    assert(
      badDraws.size === 0,
      "Champions League",
      `Every league of 4 to 36 players is drawn fairly: full, balanced, no rematch ${[...badDraws].slice(0, 5).join("; ")}`
    );
    const four = championsFormat(defaultSettings(4));
    assert(
      sizes.every((n) => validSettings(defaultSettings(n))) &&
        [3, 37, 4.5].every((n) => !validSettings({ ...defaultSettings(4), players: n })) &&
        !validSettings({ ...defaultSettings(4), bracket: 8 }) &&
        four.totalMatches === 6 &&
        four.directRound === "Final",
      "Champions League",
      "Every size has a sound default; four players all meet and the top two play the final"
    );
    assert(
      canHostChampions("ADMIN") &&
        canHostChampions("SCIENTIFIC") &&
        ALL_ROLES.filter((role) => canHostChampions(role)).length === 2,
      "Champions League",
      "Only ADMIN and SCIENTIFIC run the league"
    );
    // Six groups of three, one member per pot: keeping every groupmate apart is possible.
    const squadIds = Array.from({ length: 18 }, (_, i) => `p${i}`);
    const squadOf = (id: string) => String(Number(id.slice(1)) % 6);
    const inThreePots = { ...defaultSettings(18), matchesEach: 6 };
    assert(
      cutPots(squadIds, championsFormat(inThreePots).potSize).length === 3 &&
        Array.from({ length: 40 }).every(() =>
          drawLeague(inThreePots, squadIds, Math.random, squadOf).every((m) => squadOf(m.home) !== squadOf(m.away))
        ),
      "Champions League",
      "Groupmates are not drawn against each other when the pots allow it"
    );
    assert(
      seedEntries([
        { name: "low", xp: 5, seed: null },
        { name: "high", xp: 90, seed: null },
        { name: "manual", xp: 0, seed: 0 },
      ]).map((e) => e.name).join() === "manual,high,low",
      "Champions League",
      "Pots follow the host's order first, then XP"
    );

    // ---- Duels: two players a side, a0 a1 against b0 b1 (and c0 c1), three problems, one hour ----
    type Sent = [player: string, minute: number, problem: string, ok?: boolean];
    interface DuelOptions {
      teams?: number;
      left?: Record<string, number>;
      read?: Record<string, number>;
      /** Sprint: minutes per problem. */
      each?: number;
      /** Problems that are for one side only. */
      only?: Record<string, number>;
      freeze?: { from: number; side: number | null };
    }
    const at = (m: number) => m * 60_000;
    const duelInput = (rules: DuelRulesKey, sent: Sent[], minute: number, o: DuelOptions = {}): DuelJudgeInput => ({
      rules,
      teams: o.teams ?? 2,
      problems: ["A", "B", "C"].map((id, i) => ({ id, points: 100 * (i + 1), team: o.only?.[id] ?? null })),
      submissions: sent.map(([playerId, m, problemId, ok = true], i) => ({ playerId, problemId, ok, cfId: i, sentAt: at(m) })),
      players: ["a0", "a1", "b0", "b1", "c0", "c1"].slice(0, 2 * (o.teams ?? 2)).map((id) => ({
        id,
        team: "abc".indexOf(id[0]),
        leftAt: o.left?.[id] === undefined ? null : at(o.left[id]),
        checkedAt: at(o.read?.[id] ?? minute),
      })),
      startedAt: 0,
      endsAt: at(o.each ? o.each * 3 : 60),
      minutesPerProblem: o.each,
      now: at(minute),
    });
    const teamDuel = (rules: DuelRulesKey, sent: Sent[], minute: number, o: DuelOptions = {}) => {
      let input = duelInput(rules, sent, minute, o);
      if (o.freeze) input = freezeFor(input, at(o.freeze.from), o.freeze.side).input;
      const v = judgeDuel(input);
      const icpc = rules === "ICPC" || rules === "FREESTYLE";
      const table = v.standings.map((r) => `${r.place}${"abc"[r.team]}${icpc ? `${r.solved}/${r.penalty}` : r.points}`);
      const sprint = o.each ? ` p${v.opened}${v.closesAt === null ? "" : `-${v.closesAt / 60_000}`}` : "";
      return `${table.join(" ")} ${v.ending ?? "on"}${v.over ? ` ${v.winner === null ? "draw" : "abc"[v.winner]}` : ""}${sprint}`;
    };
    const DUEL_CASES: [string, string, string][] = [
      ["ICPC: any member's solve counts once, wrong tries of the whole team cost 20 minutes",
        teamDuel("ICPC", [["a0", 4, "A", false], ["a1", 10, "A"], ["a0", 12, "A"], ["b0", 25, "A"]], 30), "1b1/25 2a1/30 on"],
      ["ICPC: a wrong try on a problem never solved costs nothing",
        teamDuel("ICPC", [["a0", 4, "B", false], ["a1", 10, "A"], ["b0", 12, "A"]], 61), "1a1/10 2b1/12 time a"],
      ["ICPC: more solved beats less time",
        teamDuel("ICPC", [["a0", 1, "A"], ["b0", 50, "A"], ["b1", 50, "B"]], 61), "1b2/100 2a1/1 time b"],
      ["ICPC: the same solved and the same time is a draw",
        teamDuel("ICPC", [["a0", 10, "A"], ["a1", 30, "B"], ["b0", 20, "A"], ["b1", 20, "B"]], 61), "1a2/40 1b2/40 time draw"],
      ["ICPC: everything solved by both in the same time ends early as a draw",
        teamDuel("ICPC", [["a0", 1, "A"], ["a0", 2, "B"], ["a0", 3, "C"], ["b0", 1, "C"], ["b0", 2, "A"], ["b0", 3, "B"]], 30),
        "1a3/6 1b3/6 played draw"],
      ["A draw at the bell waits for the last seconds to be read",
        teamDuel("ICPC", [["a0", 10, "A"], ["b0", 10, "A"]], 60.2), "1a1/10 1b1/10 on"],
      ["and a solve in the last second breaks it",
        teamDuel("ICPC", [["a0", 10, "A"], ["b0", 10, "A"], ["b1", 59.9, "B"]], 60.4), "1b2/69 2a1/10 time b"],
      ["Three teams: two level on top is a draw, not a win for the first listed",
        teamDuel("ICPC", [["c0", 7, "A"], ["b0", 7, "B"]], 61, { teams: 3 }), "1b1/7 1c1/7 3a0/0 time draw"],
      ["Lockout: nobody solved anything is a draw", teamDuel("LOCKOUT", [], 61), "1a0 1b0 time draw"],
      ["Lockout: one point apart at the bell is not a draw",
        teamDuel("LOCKOUT", [["a0", 50, "A"]], 61), "1a100 2b0 time a"],
      ["Sprint: only the first problem is open, until its time is up",
        teamDuel("SPRINT", [], 9, { each: 10 }), "1a0 1b0 on p1-10"],
      ["Sprint: a solve opens the next one at once, with its own full time",
        teamDuel("SPRINT", [["a0", 4, "A"]], 5, { each: 10 }), "1a100 2b0 on p2-14"],
      ["Sprint: a problem nobody solves is skipped without points",
        teamDuel("SPRINT", [], 12, { each: 10 }), "1a0 1b0 on p2-20"],
      ["Sprint: a solve of a problem that is not open does not count",
        teamDuel("SPRINT", [["a0", 3, "B"], ["b0", 12, "A"]], 13, { each: 10 }), "1a0 1b0 on p2-20"],
      ["Sprint: the second to solve gets nothing",
        teamDuel("SPRINT", [["a0", 4, "A"], ["b0", 4.5, "A"]], 5, { each: 10 }), "1a100 2b0 on p2-14"],
      ["Sprint: a lead nobody can catch ends it",
        teamDuel("SPRINT", [["a0", 1, "A"], ["a0", 2, "B"], ["a0", 3, "C"]], 4, { each: 10 }), "1a600 2b0 played a p3"],
      ["Sprint: points of skipped problems cannot be won back",
        teamDuel("SPRINT", [["a0", 1, "A"]], 32, { each: 10 }), "1a100 2b0 played a p3"],
      ["Sprint: whoever solves the open problem first takes it",
        teamDuel("SPRINT", [["a0", 1, "A"], ["b0", 2, "B"], ["a0", 3, "B"]], 4, { each: 10 }), "1b200 2a100 on p3-12"],
      ["Sprint: 100 + 200 against 300 is a draw",
        teamDuel("SPRINT", [["a0", 1, "A"], ["a0", 2, "B"], ["b0", 3, "C"]], 4, { each: 10 }), "1a300 1b300 played draw p3"],
      ["Sprint: nobody solved anything is a draw once the last problem has closed",
        teamDuel("SPRINT", [], 31, { each: 10 }), "1a0 1b0 time draw p3"],
      ["Freestyle: each side has its own problem and the common one",
        teamDuel("FREESTYLE", [["a0", 5, "A"], ["a0", 9, "B"], ["b0", 5, "A"], ["b0", 9, "B"]], 30, { only: { B: 0, C: 1 } }),
        "1a2/14 2b1/5 played a"],
      ["Freestyle: it ends when both have solved all of theirs",
        teamDuel("FREESTYLE", [["a0", 5, "A"], ["a0", 9, "B"], ["b0", 5, "A"], ["b0", 9, "C"]], 30, { only: { B: 0, C: 1 } }),
        "1a2/14 1b2/14 played draw"],
      ["Freeze: a side sees its own solves and not the others'",
        teamDuel("ICPC", [["a0", 5, "A"], ["b0", 51, "A"], ["b0", 52, "B"], ["a0", 53, "B"]], 55, { freeze: { from: 50, side: 0 } }),
        "1a2/58 2b0/0 on"],
      ["Freeze: a visitor sees neither",
        teamDuel("ICPC", [["a0", 5, "A"], ["b0", 51, "A"], ["a0", 53, "B"]], 55, { freeze: { from: 50, side: null } }),
        "1a1/5 2b0/0 on"],
      ["ICPC: nobody solved anything is a draw", teamDuel("ICPC", [], 61), "1a0/0 1b0/0 time draw"],
      ["ICPC: it ends early once nobody can catch the leader",
        teamDuel("ICPC", [["a0", 1, "A"], ["a1", 2, "B"], ["a1", 3, "C"], ["b0", 4, "A"]], 30), "1a3/6 2b1/4 played a"],
      ["ICPC: it goes on while a rival could still draw level",
        teamDuel("ICPC", [["a0", 1, "A"], ["a0", 2, "B"], ["a0", 30, "C"], ["b0", 1, "A"], ["b0", 2, "B"]], 30.9), "1a3/33 2b2/3 on"],
      ["ICPC: a rival's wrong tries count against what they could still reach",
        teamDuel("ICPC", [["a0", 1, "A"], ["a0", 2, "B"], ["a0", 30, "C"], ["b0", 1, "A"], ["b0", 2, "B"], ["b0", 5, "C", false]], 30.9),
        "1a3/33 2b2/3 played a"],
      ["ICPC: a leader with a problem left can always be passed",
        teamDuel("ICPC", [["a0", 1, "A"], ["a0", 2, "B"]], 59), "1a2/3 2b0/0 on"],
      ["ICPC: a member not read yet holds an early end back",
        teamDuel("ICPC", [["a0", 1, "A"], ["a1", 2, "B"], ["a1", 3, "C"]], 30, { read: { b1: 2 } }), "1a3/6 2b0/0 on"],
      ["Lockout: the first solve takes the points and locks the problem",
        teamDuel("LOCKOUT", [["a0", 5, "A"], ["b0", 6, "A"], ["b1", 7, "B"]], 20), "1b200 2a100 on"],
      ["Lockout: a lead nobody can catch ends it",
        teamDuel("LOCKOUT", [["a0", 5, "C"], ["b0", 6, "A"], ["a1", 7, "B"]], 20), "1a500 2b100 played a"],
      ["Lockout: level points are a draw",
        teamDuel("LOCKOUT", [["a0", 5, "C"], ["b0", 6, "A"], ["b1", 7, "B"]], 20), "1a300 1b300 played draw"],
      ["Lockout: with three teams only the best one wins",
        teamDuel("LOCKOUT", [["c0", 5, "B"], ["a0", 6, "A"]], 61, { teams: 3 }), "1c200 2a100 3b0 time c"],
      ["A member not read yet holds the result back",
        teamDuel("LOCKOUT", [["a0", 5, "A"]], 61, { read: { b1: 59 } }), "1a100 2b0 on"],
      ["Solves before the start, after the end and after leaving do not count",
        teamDuel("ICPC", [["a0", -1, "A"], ["b0", 61, "A"], ["a1", 9, "B"]], 62, { left: { a1: 8 } }), "1a0/0 1b0/0 time draw"],
      ["A team plays on without a member who left",
        teamDuel("ICPC", [["a1", 5, "A"], ["a0", 9, "B"]], 20, { left: { a1: 8 } }), "1a2/14 2b0/0 on"],
      ["The last team left wins, whatever the score",
        teamDuel("ICPC", [["a1", 5, "A"]], 20, { left: { a0: 8, a1: 9 } }), "1b0/0 2a1/5 walkover b"],
    ];
    for (const [name, got, want] of DUEL_CASES) assert(got === want, "Duel rules", `${name} ${got === want ? "" : got}`);
    const frozen = freezeFor(duelInput("ICPC", [["b0", 51, "A"], ["b1", 52, "A", false], ["b0", 40, "B"]], 55), at(50), 0);
    assert(
      frozen.frozen && JSON.stringify(frozen.hidden) === '{"1:A":2}',
      "Duel rules",
      "Freeze: the tries sent after it are counted, without their verdicts"
    );
    const typed = parseProblemList("1900A, 1901/b\nhttps://codeforces.com/contest/1902/problem/C1\ncodeforces.com/problemset/problem/4/a, 1900a; hello");
    assert(
      typed.ids.join() === "1900A,1901B,1902C1,4A" && typed.bad.join() === "hello",
      "Duel rules",
      "Own list: ids and links are read, doubles dropped, the rest reported"
    );
    const raw = {
      problemCount: 3, ratingMin: 800, ratingMax: 1000, tags: ["dp" as const, "math" as const], avoidTags: ["dp" as const],
      sinceYear: null, customProblems: [] as string[], durationMinutes: 60, minutesPerProblem: 10, freezeMinutes: 20,
    };
    const settledAs = (rules: DuelRulesKey, change: object = {}) => {
      const r = settleDuelSettings(rules, { ...raw, ...change });
      return typeof r === "string" ? r : [r.problemCount, r.durationMinutes, r.minutesPerProblem, r.freezeMinutes, r.tags.join("+")].join();
    };
    assert(
      settledAs("ICPC") === "3,60,,20,math" &&
        settledAs("LOCKOUT") === "3,60,,0,math" &&
        settledAs("SPRINT") === "3,30,10,0,math" &&
        settledAs("ICPC", { customProblems: ["1a", "1A", "2B"] }) === "2,60,,20,math" &&
        settledAs("ICPC", { freezeMinutes: 60 }).startsWith("The freeze") &&
        settledAs("ICPC", { ratingMin: 1200 }).startsWith("The highest"),
      "Duel rules",
      "Settings: rules keep only what they use, and contradictions are refused"
    );

    // A match is judged from the raw submissions, so every odd case is a small list of them.
    const kickOff = new Date("2027-01-10T18:00:00Z");
    const cfSub = (id: number, minute: number, index: string, verdict?: string) => ({
      id,
      creationTimeSeconds: kickOff.getTime() / 1000 + minute * 60,
      verdict,
      problem: { contestId: 1, index },
    });
    const judge = (homeSubs: ReturnType<typeof cfSub>[], awaySubs: ReturnType<typeof cfSub>[], minute: number) => {
      const r = judgePeriod({
        problems: ["A", "B", "C"].map((x) => ({ id: x, problemId: `1${x}` })),
        startedAt: kickOff,
        endsAt: new Date(kickOff.getTime() + 45 * 60_000),
        homeSubs,
        awaySubs,
        now: new Date(kickOff.getTime() + minute * 60_000),
      });
      return `${r.goals.map((g) => g.scorer?.[0] ?? "-").join("")} ${r.homeCards}:${r.awayCards} ${r.over ? "over" : "on"}`;
    };
    const MATCH_CASES: [string, string, string][] = [
      ["A goal goes to whoever solved first, and 2-0 does not end the match",
        judge([cfSub(1, 5, "A", "OK"), cfSub(3, 9, "B", "OK")], [cfSub(2, 6, "A", "OK")], 20), "hh- 0:0 on"],
      ["Solves before kick-off and after the whistle do not count",
        judge([cfSub(1, -1, "A", "OK")], [cfSub(2, 46, "B", "OK")], 47), "--- 0:0 over"],
      ["All three solved ends the match early",
        judge([cfSub(1, 5, "A", "OK"), cfSub(2, 6, "B", "OK")], [cfSub(3, 7, "C", "OK")], 10), "hha 0:0 over"],
      ["The last seconds are left time to reach Codeforces' list", judge([], [], 45.1), "--- 0:0 on"],
      ["A submission still being judged holds the result back",
        judge([cfSub(1, 44, "A", "TESTING")], [cfSub(2, 44.5, "A", "OK")], 46), "a-- 0:0 on"],
      ["Its late Accepted takes the goal back",
        judge([cfSub(1, 44, "A", "OK")], [cfSub(2, 44.5, "A", "OK")], 46), "h-- 0:0 over"],
      ["A verdict that never comes cannot freeze the match", judge([cfSub(1, 44, "A")], [], 56), "--- 0:0 over"],
      ["The same second is settled by the submission id",
        judge([cfSub(9, 5, "A", "OK")], [cfSub(8, 5, "A", "OK")], 20), "a-- 0:0 on"],
      ["Wrong attempts are the cards; compile errors are not",
        judge([cfSub(1, 5, "A", "WRONG_ANSWER"), cfSub(2, 6, "A", "COMPILATION_ERROR")], [], 20), "--- 1:0 on"],
    ];
    for (const [name, got, want] of MATCH_CASES) assert(got === want, "Champions League", `${name} ${got === want ? "" : got}`);

    const level = { homeGoals: 1, awayGoals: 1, homePens: 0, awayPens: 0, penaltiesTaken: 0 };
    const route = (o: Partial<Parameters<typeof afterPeriod>[0]>) =>
      JSON.stringify(Object.values(afterPeriod({ round: "QF", period: "NORMAL", ...level, ...o })));
    assert(
      route({ round: "LEAGUE" }) === '[true,null,"PLAY"]' &&
        route({}) === '[false,"EXTRA"]' &&
        route({ period: "EXTRA" }) === '[false,"PENALTIES"]' &&
        route({ period: "EXTRA", awayGoals: 2 }) === '[true,"away","EXTRA"]' &&
        route({ period: "PENALTIES", penaltiesTaken: 2 }) === '[false,"PENALTIES"]' &&
        route({ period: "PENALTIES", penaltiesTaken: 1, awayPens: 1 }) === '[true,"away","PENALTIES"]' &&
        route({ period: "PENALTIES", penaltiesTaken: 3 }) === '[true,"home","RANK"]',
      "Champions League",
      "A league draw stands; a knockout goes to extra time, penalties, then league place"
    );

    const result = (homeId: string, awayId: string, homeGoals: number, awayGoals: number, more = {}): TableMatch => ({
      homeId, awayId, homeGoals, awayGoals, homeCards: 0, awayCards: 0, status: "FINISHED", decidedBy: "PLAY", ...more,
    });
    const order = (matches: TableMatch[], ids = "abcd") =>
      leagueTable([...ids].map((id, seed) => ({ id, seed })), matches)
        .map((r) => `${r.id}${r.points}`)
        .join(" ");
    assert(
      order([result("a", "b", 0, 1), result("c", "d", 0, 3)]) === "d3 b3 a0 c0" &&
        order([result("a", "b", 1, 0), result("c", "d", 0, 1)]) === "d3 a3 b0 c0" &&
        order([result("a", "b", 1, 1, { homeCards: 2 })], "ab") === "b1 a1" &&
        order([result("a", "b", 0, 0, { decidedBy: "VOID" })], "ab") === "a0 b0" &&
        order([result("a", "b", 0, 1, { status: "LIVE" })], "ab") === "a0 b0",
      "Champions League",
      "The table follows points, goal difference, away goals, discipline and seeding, finished matches only"
    );

    for (const { bracket, playoffs } of bracketOptions(MAX_PLAYERS)) {
      const qualifiers = playoffs ? bracket * 1.5 : bracket;
      let broken = "";
      for (let i = 0; i < 200 && !broken; i++) {
        const ties = drawBracket({ bracket, playoffs }, Math.random);
        const ranks = ties
          .flatMap((t) => [t.direct, t.home, t.away])
          .filter((r): r is number => r !== null)
          .sort((a, b) => a - b);
        if (ranks.join() !== Array.from({ length: qualifiers }, (_, r) => r + 1).join()) broken = "ranks";
        if (ties.some((t, slot) => t.slot !== slot || t.home > t.away)) broken = "slots or home side";
        if (ties.length < 2) continue;
        const half = (rank: number) =>
          Math.floor(ties.findIndex((t) => t.direct === rank || t.home === rank) / (ties.length / 2));
        for (let r = 1; r < ties.length; r += 2) if (half(r) === half(r + 1)) broken = `${r} and ${r + 1} in one half`;
      }
      const rounds = knockoutRounds({ bracket, playoffs });
      assert(
        !broken && 2 ** (rounds.length - (playoffs ? 1 : 0)) === bracket && rounds[rounds.length - 1] === "FINAL",
        "Champions League",
        `Bracket of ${bracket}${playoffs ? " with play-offs" : ""}: every qualifier once, neighbours in opposite halves ${broken}`
      );
    }

    // 5 staff roles, one capability map: what each may run, and nothing more.
    assert(
      JSON.stringify(ALL_ROLES) === JSON.stringify(Object.keys(Role)),
      "Role Capabilities",
      "The role list in lib/roles.ts matches the Prisma enum, in its order"
    );
    const MATRIX: Record<string, StaffTool[]> = {
      ADMIN: [
        "announcements",
        "learning",
        "rooms",
        "groups",
        "sheets",
        "xp",
        "puzzle",
        "attendance",
        "staff",
        "accounts",
        "attention",
        "progress",
        "camp",
      ],
      OPERATION: ["rooms", "groups", "xp", "attendance", "accounts", "progress", "camp"],
      TRAINING: ["learning", "puzzle", "progress"],
      SCIENTIFIC: ["sheets", "attention", "progress"],
      TRAINEE: [],
    };
    assert(
      Object.entries(MATRIX).every(
        ([role, tools]) => JSON.stringify(toolsFor(role)) === JSON.stringify(tools)
      ),
      "Role Capabilities",
      "Admin, Operation, Training and Scientific each run exactly their own sections"
    );
    assert(
      STAFF_ROLES.every((role) => toolsFor(role).length > 0) &&
        Object.values(STAFF_TOOLS).every((tool) => tool.roles.length > 0),
      "Role Capabilities",
      "No staff role is dead weight and no section is unowned"
    );
    assert(
      !Object.values(STAFF_TOOLS).some((tool) => tool.roles.includes("TRAINEE")),
      "Role Capabilities",
      "A trainee holds no staff tool"
    );
    assert(
      canTakeAttendance("ADMIN") &&
        canTakeAttendance("OPERATION") &&
        !canTakeAttendance("TRAINING") &&
        !canTakeAttendance("SCIENTIFIC") &&
        !canTakeAttendance("TRAINEE"),
      "Role Capabilities",
      "Attendance stays with Admin and Operation — the new roles do not inherit it"
    );
    assert(
      canManage("ADMIN", "accounts") &&
        canManage("OPERATION", "accounts") &&
        !canManage("TRAINING", "accounts") &&
        !canManage("SCIENTIFIC", "accounts") &&
        !canManage("TRAINEE", "accounts"),
      "Role Capabilities",
      "Account removal is Admin and Operation only — Training and Scientific do not inherit it"
    );
    assert(
      canManage("ADMIN", "attention") &&
        canManage("SCIENTIFIC", "attention") &&
        !canManage("OPERATION", "attention") &&
        !canManage("TRAINING", "attention") &&
        !canManage("TRAINEE", "attention"),
      "Role Capabilities",
      "The sidebar countdown is Admin and Scientific only"
    );
    const ADMIN_SELF = { id: "admin-1", role: "ADMIN" };
    const OPERATION = { id: "op-1", role: "OPERATION" };
    assert(
      accountDeleteBlockReason(ADMIN_SELF, { id: "admin-1", username: "anyone", role: "ADMIN" }) !==
        null &&
        accountDeleteBlockReason(OPERATION, { id: "op-1", username: "anyone", role: "OPERATION" }) !==
          null,
      "Account Deletion",
      "Nobody deletes his own account"
    );
    assert(
      accountDeleteBlockReason(ADMIN_SELF, {
        id: "founder-1",
        username: FOUNDER_USERNAME,
        role: "TRAINEE",
      }) !== null,
      "Account Deletion",
      "The founder account survives every delete, whatever role it holds"
    );
    assert(
      accountDeleteBlockReason(OPERATION, {
        id: "t-1",
        username: "trainee_one",
        role: "TRAINEE",
      }) === null &&
        accountDeleteBlockReason(ADMIN_SELF, {
          id: "s-1",
          username: "coach_one",
          role: "SCIENTIFIC",
        }) === null,
      "Account Deletion",
      "Operation clears a trainee and Admin clears a staff account"
    );
    assert(
      accountDeleteBlockReason(OPERATION, {
        id: "s-1",
        username: "coach_one",
        role: "SCIENTIFIC",
      }) !== null,
      "Account Deletion",
      "Only an Admin removes a staff account"
    );
    {
      const founder = { id: "founder-1", username: FOUNDER_USERNAME, role: "ADMIN" };
      const admin = { id: "admin-1", username: "admin_one", role: "ADMIN" };
      const operation = { id: "op-1", username: "op_one", role: "OPERATION" };
      const trainee = { id: "t-1", username: "trainee_one", role: "TRAINEE" };
      assert(
        passwordResetBlockReason(admin, trainee) === null &&
          passwordResetBlockReason(admin, operation) === null &&
          passwordResetBlockReason(founder, admin) === null,
        "Password Reset",
        "An Admin lets a member back in, and the founder an Admin"
      );
      assert(
        [
          passwordResetBlockReason(operation, trainee),
          passwordResetBlockReason(admin, { ...admin, id: "admin-2", username: "admin_two" }),
          passwordResetBlockReason(admin, founder),
          passwordResetBlockReason(admin, admin),
          passwordResetBlockReason(founder, founder),
        ].every((reason) => typeof reason === "string"),
        "Password Reset",
        "Nobody opens the founder's account or a fellow Admin's, and Operation resets nobody"
      );
    }
    assert(
      roleHome("ADMIN") === "/admin" &&
        roleHome("OPERATION") === "/admin/attendance" &&
        roleHome("TRAINING") === "/admin?tab=learning" &&
        roleHome("SCIENTIFIC") === "/admin?tab=sheets" &&
        roleHome("TRAINEE") === "/trainee",
      "Role Capabilities",
      "Sign-in lands every role on his own first section, never a page he cannot run"
    );
    assert(
      settingsHome("TRAINEE") === "/admin" &&
        Object.values(STAFF_TOOLS).every((tool) => tool.href.startsWith("/admin")),
      "Role Capabilities",
      "Section links all live under the staff-only /admin prefix"
    );

    // The composer, the API and the feed all read the same token rule, so one
    // suite covers where a mention starts, ends, and stops being one.
    assert(
      activeMention("nice work @Moh")?.query === "Moh" &&
        activeMention("nice work @Moh")?.from === 10 &&
        activeMention("@")?.query === "",
      "Mentions",
      "Typing @ at the start of a word opens the list with what he has typed so far"
    );
    assert(
      activeMention("email me@aast") === null &&
        activeMention("hi @Mohamed the") === null,
      "Mentions",
      "An @ inside a word, and a caret past the token, open nothing"
    );
    assert(
      JSON.stringify(mentionedNames("gg @a_b and @x for @3abdelmotall")) ===
        JSON.stringify(["a_b", "3abdelmotall"]),
      "Mentions",
      "A one-character @ is not a username, so it never becomes a link"
    );
    assert(
      JSON.stringify(mentionedNames("Well done @omar. Thanks @a_b, @x1y-- and @end...")) ===
        JSON.stringify(["omar", "a_b", "x1y", "end"]),
      "Mentions",
      "The full stop after a name ends the sentence and stays out of the name"
    );
    assert(
      JSON.stringify(applyMention("nice work @Moh", 14, "Mohamed_Mansour")) ===
        JSON.stringify({ value: "nice work @Mohamed_Mansour ", caret: 27 }) &&
        JSON.stringify(applyMention("top @Mo mate", 7, "Mohamed_Mansour")) ===
          JSON.stringify({ value: "top @Mohamed_Mansour mate", caret: 21 }),
      "Mentions",
      "A pick adds one space, never two, and parks the caret where the sentence carries on"
    );
    assert(
      applyMention("gg @a and more", 14, "3bdelbary") === null &&
        applyMention("well done Mohamed", 17, "3bdelbary") === null,
      "Mentions",
      "A caret that has left the token splices nothing, so no words get swallowed"
    );
  }

  // 6. Notifications — a dated window the server reads, marks the browser keeps.
  console.log("Suite 6: Notification Bell");
  {
    const now = Date.parse("2026-10-26T12:00:00.000Z");
    const iso = (ms: number) => new Date(ms).toISOString();

    assert(
      feedWindowStart(now).getTime() === now - 7 * 86_400_000,
      "Notifications",
      "The feed looks back exactly a week, so even a dormant account reads no archive"
    );

    const sheet = (id: string, at: number): NotificationItem => ({
      id,
      kind: "sheet",
      title: `Sheet ${id}`,
      detail: "Level 1 sheet",
      href: notificationHref("sheet"),
      createdAt: iso(at),
    });
    const merged = mergeNotifications([
      [sheet("b", now - 2 * 86_400_000), sheet("a", now - 5 * 86_400_000)],
      [
        {
          id: "c",
          kind: "puzzle",
          title: "Puzzle c",
          detail: "Daily puzzle",
          href: notificationHref("puzzle"),
          createdAt: iso(now - 3_600_000),
        },
      ],
    ]);
    assert(
      JSON.stringify(merged.map((item) => item.id)) === JSON.stringify(["c", "b", "a"]),
      "Notifications",
      "Every kind shares one panel, newest first"
    );
    assert(
      mergeNotifications([Array.from({ length: 30 }, (_, i) => sheet(String(i), now - i))]).length ===
        MAX_NOTIFICATIONS,
      "Notifications",
      "The reply is capped, so one publish spree cannot flood the bell"
    );
    assert(
      notificationHref("material") === "/trainee?section=learning" &&
        notificationHref("puzzle") === "/?tab=daily_puzzle" &&
        notificationHref("duel") === "/duels",
      "Notifications",
      "A material opens the Materials tab, a puzzle the feed's puzzle tab and a challenge the duels page"
    );
    assert(
      notificationAge(iso(now - 30_000), now) === "just now" &&
        notificationAge(iso(now - 40 * 60_000), now) === "40 min ago" &&
        notificationAge(iso(now - 3 * 3_600_000), now) === "3 h ago" &&
        notificationAge(iso(now - 4 * 86_400_000), now) === "4 d ago" &&
        notificationAge(iso(now - 65 * 86_400_000), now) === "2 mo ago",
      "Notifications",
      "Age reads in the short Codeforces units, never raw milliseconds"
    );

    assert(
      notificationKey({ kind: "sheet", id: "x" }) === "sheet:x" &&
        notificationKey({ kind: "puzzle", id: "x" }) === "puzzle:x",
      "Notifications",
      "A sheet and a puzzle sharing an id stay two different rows"
    );
    assert(
      (["announcement", "sheet", "material", "puzzle", "duel", "match"] as const).every((kind) =>
        NOTIFICATION_KEY.test(notificationKey({ kind, id: "cmg3x9k2h0001abcd" }))
      ) &&
        !NOTIFICATION_KEY.test("anything else") &&
        !NOTIFICATION_KEY.test(`sheet:${"x".repeat(200)}`),
      "Notifications",
      "Only the mark of a real row can be stored as read"
    );
    assert(
      hideRead(merged, ["puzzle:c"]).map((item) => item.id).join(",") === "b,a",
      "Notifications",
      "A marked row leaves the panel and the others keep their order"
    );
    assert(
      hideRead(merged, []).length === merged.length &&
        hideRead(merged, ["sheet:gone"]).length === merged.length,
      "Notifications",
      "Nothing is hidden before the first mark, and an unknown mark hides nothing"
    );
    assert(
      withReadKey(["sheet:a"], "sheet:a").join(",") === "sheet:a",
      "Notifications",
      "Marking the same row twice stores one key"
    );
    const spillover = withReadKey(
      Array.from({ length: MAX_READ_KEYS }, (_, i) => `sheet:${i}`),
      "sheet:latest"
    );
    assert(
      spillover.length === MAX_READ_KEYS &&
        spillover[spillover.length - 1] === "sheet:latest" &&
        !spillover.includes("sheet:0"),
      "Notifications",
      "The stored marks stay bounded and lose the oldest, never the newest"
    );

    // The badge and the list are one derivation, or a row could be hidden from the
    // panel while still counting as new on the bell.
    const bell = readFileSync(
      join(process.cwd(), "src/components/codeforces/NotificationsBell.tsx"),
      "utf8"
    );
    assert(
      bell.includes("const visible = hideRead(items, read)") &&
        bell.includes("const unread = visible.length") &&
        !bell.includes("items.map("),
      "Notifications",
      "The bell counts exactly the rows it renders"
    );

    // The bell only announces that something exists; an answer in that payload
    // would hand every trainee the puzzle and MCQ keys.
    const notificationsRoute = readFileSync(
      join(process.cwd(), "src/app/api/notifications/route.ts"),
      "utf8"
    );
    assert(
      !notificationsRoute.includes("mcqAnswer") && !notificationsRoute.includes("correctAnswer"),
      "Notifications",
      "The notification payload selects no answer column at all"
    );
    assert(
      !notificationsRoute.includes("searchParams") && !notificationsRoute.includes("req.url"),
      "Notifications",
      "No caller picks the feed's window, so nobody can ask it for the archive"
    );
    assert(
      isCalendarDate("2028-02-29") &&
        !isCalendarDate("2026-02-31") &&
        !isCalendarDate("2026-13-01") &&
        !isCalendarDate("26-1-1"),
      "Resilience",
      "Only a day that exists in the calendar is accepted as a date"
    );
    const prismaSource = readFileSync(join(process.cwd(), "src/lib/prisma.ts"), "utf8");
    const retried = prismaSource.slice(prismaSource.indexOf("const READS"), prismaSource.indexOf("]);"));
    assert(
      retried.includes('"findMany"') &&
        !/create|update|delete|upsert|execute/i.test(retried) &&
        prismaSource.includes("if (!READS.has(operation)) throw err"),
      "Resilience",
      "A lost connection is asked again for reads only, never for a write"
    );
    const puzzleCard = readFileSync(
      join(process.cwd(), "src/components/master-plan/DailyPuzzleCard.tsx"),
      "utf8"
    );
    assert(
      /const canPick = [^;]*feedback !== "correct"/.test(puzzleCard) &&
        puzzleCard.includes('setFeedback(res.ok ? "incorrect" : "failed")'),
      "Daily puzzle",
      "A wrong answer leaves the options open, and an ungraded one is not called wrong"
    );
    const traineeTabs = readFileSync(
      join(process.cwd(), "src/components/dashboard/TraineeDashboardClient.tsx"),
      "utf8"
    );
    assert(
      traineeTabs.includes('sectionOf(useSearchParams().get("section"))') &&
        traineeTabs.includes('param === "learning"'),
      "Notifications",
      "The dashboard reads ?section= so a material notification lands on Materials"
    );
  }

  {
    // A signed-in cookie outlives its account. The session has to end with the row, or
    // the site looks signed in while every private page sends the visitor to /login.
    const { authOptions } = await import("../src/lib/auth");
    const realFindUnique = prisma.user.findUnique;
    const readSession = (id: string) =>
      Promise.resolve(
        authOptions.callbacks!.jwt!({ token: { id, role: "ADMIN" } } as never)
      ).then(
        (token) => ({ ended: false, role: token.role }),
        () => ({ ended: true, role: undefined })
      );
    try {
      prisma.user.findUnique = (async () => null) as never;
      const gone = await readSession("test-deleted-account");
      prisma.user.findUnique = (async () => {
        throw new Error("the database is asleep");
      }) as never;
      const asleep = await readSession("test-unreachable-account");
      assert(
        gone.ended && !asleep.ended && asleep.role === "ADMIN",
        "Session",
        "A deleted account is signed out, a sleeping database signs nobody out"
      );
    } finally {
      prisma.user.findUnique = realFindUnique;
    }

    const nativePrompts = readdirSync(join(process.cwd(), "src"), { recursive: true })
      .map(String)
      .filter((file) => /\.tsx?$/.test(file))
      .filter((file) =>
        /(^|[^\w.]|window\.)(?<!function )(confirm|alert)\(/m.test(
          readFileSync(join(process.cwd(), "src", file), "utf8").replace(/^\s*(\/\/|\*).*$/gm, "")
        )
      );
    assert(
      nativePrompts.length === 0,
      "Feedback",
      "Questions use the site's own dialog, never the browser's",
      nativePrompts.join(", ")
    );
  }

  // 7. The lab clock is Cairo civil time, DST included. Egypt left daylight saving
  // on 2026-10-30, so a hard-coded offset would state the wrong hour from April on.
  console.log("Suite 7: Cairo Lab Clock");
  {
    const winter = new Date("2026-12-20T12:00:00Z");
    const summer = new Date("2027-07-15T12:00:00Z");

    assert(labOffsetHours(winter) === 2, "Lab Clock", "Winter reads UTC+2");
    assert(labOffsetHours(summer) === 3, "Lab Clock", "Summer reads UTC+3");
    assert(
      labOffsetLabel(winter) === "UTC+2" && labOffsetLabel(summer) === "UTC+3",
      "Lab Clock",
      "The label every clock carries follows the offset"
    );
    assert(
      formatServerTime(winter).endsWith(" UTC+2"),
      "Lab Clock",
      `A formatted winter timestamp names its own offset (got "${formatServerTime(winter)}")`
    );

    // The box a coach types a contest's start in holds Cairo time, on any laptop.
    assert(
      labInputToDate("2027-01-16T18:00").toISOString() === "2027-01-16T16:00:00.000Z" &&
        labInputToDate("2027-07-15T18:00").toISOString() === "2027-07-15T15:00:00.000Z",
      "Lab Clock",
      "A typed start time is read on the Cairo clock, winter and summer"
    );
    // 23 April 2026 ends an hour early, 29 October 2026 lives its last hour twice.
    const aroundTheChange = ["2026-04-23T23:30", "2026-04-24T01:30", "2026-10-29T22:30", "2026-10-30T00:30"];
    assert(
      aroundTheChange.every((typed) => labInputValue(labInputToDate(typed)) === typed),
      "Lab Clock",
      "A start time comes back as it was typed, even beside a clock change"
    );

    const shifted = getServerTimeDate(new Date("2026-12-20T00:30:00Z"));
    assert(
      shifted.getFullYear() === 2026 &&
        shifted.getMonth() === 11 &&
        shifted.getDate() === 20 &&
        shifted.getHours() === 2 &&
        shifted.getMinutes() === 30,
      "Lab Clock",
      "Fields read as the Cairo wall clock, so a +00:30Z instant is 02:30 in the lab"
    );
    assert(
      cairoDateString(new Date("2026-12-20T22:30:00Z")) === "2026-12-21",
      "Lab Clock",
      "The lab day rolls over at Cairo midnight, not at 00:00 UTC"
    );

    const winterDay = labDayRangeUtc("2026-12-20");
    const summerDay = labDayRangeUtc("2027-07-15");
    assert(
      winterDay.start.toISOString() === "2026-12-19T22:00:00.000Z",
      "Lab Clock",
      `A winter lab day starts at 22:00Z the night before (got ${winterDay.start.toISOString()})`
    );
    assert(
      summerDay.start.toISOString() === "2027-07-14T21:00:00.000Z",
      "Lab Clock",
      `A summer lab day starts at 21:00Z the night before (got ${summerDay.start.toISOString()})`
    );
    assert(
      winterDay.end.getTime() - winterDay.start.getTime() === 24 * 60 * 60 * 1000,
      "Lab Clock",
      "An ordinary lab day is exactly 24 hours of instants"
    );
    // Clocks jump forward at lab midnight, so that calendar day has 23 hours in it.
    const springForward = labDayRangeUtc("2026-04-23");
    assert(
      (springForward.end.getTime() - springForward.start.getTime()) / 3600000 === 23,
      "Lab Clock",
      "The spring-forward lab day is 23 hours, so an attendance window never swallows an hour"
    );
    const fallBack = labDayRangeUtc("2026-10-29");
    assert(
      (fallBack.end.getTime() - fallBack.start.getTime()) / 3600000 === 25,
      "Lab Clock",
      "The fall-back lab day is 25 hours"
    );

    const reset = getTimeUntilLabMidnight(new Date("2026-12-20T10:00:00.000Z"));
    assert(
      reset.hours === 12 && reset.minutes === 0 && reset.seconds === 0,
      "Lab Clock",
      `The puzzle resets at lab midnight (got ${reset.formatted} at noon lab time)`
    );
    const springReset = getTimeUntilLabMidnight(new Date("2026-04-22T22:00:00.000Z"));
    assert(
      springReset.hours === 23 && springReset.minutes === 0 && springReset.seconds === 0,
      "Lab Clock",
      `The countdown counts the short day, not 24 hours (got ${springReset.formatted})`
    );

    // Copy rule: a clock states a derived offset, because a typed "UTC+3" would
    // silently become a lie every April.
    for (const [file, needle] of [
      ["src/components/codeforces/CodeforcesFooter.tsx", "labOffsetLabel"],
      ["src/components/master-plan/DailyPuzzleCard.tsx", "getTimeUntilLabMidnight"],
      ["src/lib/attendance-day.ts", "labDayRangeUtc"],
    ] as const) {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      assert(
        source.includes(needle) && !source.includes("UTC+3"),
        "Lab Clock",
        `${file.split("/").pop()} derives the offset instead of typing UTC+3`
      );
    }
  }

  {
    const account = { username: "new_member", password: "long-enough" };
    const names = ["  Ahmed Mohamed  ", "محمد عبد الرحمن", "", "A", "<b>x</b>"].map(
      (name) => newAccountSchema.safeParse({ ...account, name }).data?.name ?? null
    );
    assert(
      JSON.stringify(names) === JSON.stringify(["Ahmed Mohamed", "محمد عبد الرحمن", null, null, null]) &&
        !newAccountSchema.safeParse(account).success,
      "Registration",
      `A new account needs a readable full name, in any alphabet (got ${JSON.stringify(names)})`
    );
  }

  {
    const at = (day: string) => new Date(`2026-12-${day}T16:00:00Z`);
    const member = (id: string, handle: string | null = id, joined = "01") => ({
      id, username: id, name: id, handle, createdAt: at(joined),
    });
    const { problems, members } = groupProgress({
      now: at("28"),
      members: [member("steady"), member("away"), member("silent"), member("fresh", null, "26")],
      sessions: [
        { date: at("27"), present: ["steady", "silent", "fresh"] },
        { date: at("26"), present: ["visitor_of_another_group"] },
        { date: at("20"), present: ["steady", "silent"] },
        { date: at("13"), present: ["steady", "silent", "away"] },
      ],
      problems: ["1A", "2B", "1A"],
      solves: [
        { userId: "steady", problem: "1A", at: at("27") },
        { userId: "steady", problem: "2B", at: at("10") },
        { userId: "away", problem: "1A", at: at("20") },
        { userId: "silent", problem: "1A", at: at("05") },
        // Not on their sheets, so it is no sign of work.
        { userId: "silent", problem: "9Z", at: at("27") },
      ],
    });
    const seen = Object.fromEntries(
      members.map((m) => [m.id, `${m.sessions.filter((s) => s.present).length}/${m.sessions.length} ${m.solved} ${m.concerns}`])
    );
    assert(
      problems === 2 &&
        seen.steady === "3/3 2 " &&
        seen.away === "1/3 1 sessions" &&
        seen.silent === "3/3 1 solves" &&
        seen.fresh === "1/1 0 handle" &&
        members[0].id === "away" &&
        members[3].id === "steady",
      "Group Progress",
      `Days before joining and other groups' days are not missed, and whoever needs a word comes first (got ${JSON.stringify(seen)})`
    );
  }

  {
    const told = (type: XpType, amount: number, reason: string, staff = false) => {
      const row = xpHistoryRow({ id: "x", type, amount, reason, pastSeason: false, createdAt: new Date() }, staff, null);
      return [row.title, row.detail, row.by].join(" | ");
    };
    const manual = 'Manual adjustment by Omar for Sara: "Late to the lab" (-5 XP)';
    const lines = [
      told("ATTENDANCE_SESSION", 30, "Awarded attendance for Training Session — 2026-12-23 [abc] (+30 XP)"),
      told("ATTENDANCE_SESSION", -30, "Reversed attendance for Training Session — 2026-12-23 [abc] (-30 XP)"),
      told("SHEET_REGULAR", 10, 'Solved Sheet Problem: [4A] Watermelon in "Week 1" (+10 XP) [sheet:s problem:4A]'),
      told("SHEET_REGULAR", 10, 'Solved Sheet Task: "A. Sum" in "Week 1" (+10 XP) [sheet:s task:t]'),
      told("DUEL_WIN", 15, "1v1 ICPC Duel Victory vs @rival (+15 XP) [duel:d] [opp:o]"),
      told("MANUAL_ADJUSTMENT", -5, manual),
      told("MANUAL_ADJUSTMENT", -5, manual, true),
      told("DAILY_PUZZLE", 15, "demo"),
    ];
    assert(
      JSON.stringify(lines) ===
        JSON.stringify([
          "Attended a session | 2026-12-23 | ",
          "Attendance corrected | 2026-12-23 | ",
          "Solved a sheet problem | 4A Watermelon · Week 1 | ",
          "Solved a sheet problem | A. Sum · Week 1 | ",
          "Won a duel | @rival | ",
          "Adjusted by staff | Late to the lab | ",
          "Adjusted by staff | Late to the lab | Omar",
          "Solved the daily puzzle |  | ",
        ]),
      "XP History",
      `A ledger row reads as a sentence, without its keys, and only staff see who adjusted it (got ${JSON.stringify(lines)})`
    );
  }

  {
    const run = (from: string, to: string, done: number, left: number, failed: string[]) => ({
      startedAt: `2026-12-28T${from}:00.000Z`,
      finishedAt: `2026-12-28T${to}:00.000Z`,
      done,
      left,
      failures: failed.map((handle) => ({ handle, error: "x" })),
    });
    const night = run("02:00", "02:04", 100, 30, ["old_name"]);
    const first = joinSync(night, run("09:00", "09:01", 40, 0, ["ratings", "gone"]));
    const both = joinSync(first, run("09:01", "09:02", 12, 0, ["ratings"]));
    assert(
      first.done === 40 &&
        both.done === 52 &&
        both.startedAt === first.startedAt &&
        both.failures.map((failure) => failure.handle).join() === "ratings,gone" &&
        JSON.stringify(parseLastSync(JSON.stringify(both))) === JSON.stringify(both) &&
        parseLastSync("not json") === null &&
        parseLastSync("{}") === null,
      "Last Sync",
      "Batches of one press add up, the night's run stays apart, and a broken note shows nothing"
    );
  }

  {
    assert(
      dailyPuzzleXp(20, false) === 20 && dailyPuzzleXp(20, true) === 10 && dailyPuzzleXp(15, true) === 8 &&
        dailyPuzzleXp(900, false) === 20 && dailyPuzzleXp(0, true) === 5,
      "Daily puzzle",
      "A wrong answer halves what the puzzle pays, inside the allowed band"
    );
    // 23:30 in Cairo on the last day of the year, which is still that day in the lab.
    const week = scheduleDays(3, new Date("2026-12-31T21:30:00Z"));
    assert(
      week.join() === "2026-12-31,2027-01-01,2027-01-02" &&
        new Set(scheduleDays(MAX_DAYS_AHEAD, new Date("2027-04-28T10:00:00Z"))).size === MAX_DAYS_AHEAD,
      "Daily puzzle",
      `Puzzles are written for lab days, across a new year and a clock change (got ${week.join()})`
    );
  }

  {
    const fonts = tailwindConfig.theme?.extend?.fontFamily as Record<string, string[]>;
    assert(
      fonts.sans[0] === "var(--font-sans)" && fonts.mono[0] === "var(--font-mono)",
      "Look and feel",
      "font-sans and font-mono are the platform's own fonts, not whatever the device has"
    );
  }

  console.log("Suite 8: Submission-Based Handle Verification");
  {
    const challenge = { contestId: 4, index: "A", issuedAt: 1_700_000_000, expiresAt: 1_700_000_300 };
    const encoded = encodeVerificationChallenge(challenge);
    const decoded = decodeVerificationChallenge(encoded);
    assert(
      decoded !== null &&
        decoded.contestId === 4 &&
        decoded.index === "A" &&
        decoded.issuedAt === 1_700_000_000 &&
        decoded.expiresAt === 1_700_000_300,
      "Handle Verify",
      "Challenge encodes and decodes cleanly"
    );
    assert(
      decodeVerificationChallenge("AAST-K4T9M") === null,
      "Handle Verify",
      "Legacy first-name codes decode to null so trainees get a fresh submission challenge"
    );
    const pwEncoded = encodeVerificationChallenge(challenge, "PWV1");
    assert(
      decodeVerificationChallenge(pwEncoded, "PWV1") !== null &&
        decodeVerificationChallenge(pwEncoded, "CFV1") === null &&
        decodeVerificationChallenge(encoded, "PWV1") === null,
      "Handle Verify",
      "Password-reset (PWV1) and handle-verification (CFV1) challenges never collide"
    );
    assert(
      buildVerificationProblemUrl(4, "a") === "https://codeforces.com/problemset/problem/4/A" &&
        buildVerificationSubmitUrl(4, "a") === "https://codeforces.com/contest/4/submit/A",
      "Handle Verify",
      "Builds canonical Codeforces problem and direct submit URLs"
    );

    const matched = matchVerificationSubmission(
      [
        {
          id: 101,
          contestId: 4,
          creationTimeSeconds: 1_700_000_045,
          problem: { contestId: 4, index: "A", name: "Watermelon", tags: [] },
          verdict: "COMPILATION_ERROR",
        },
      ],
      challenge
    );
    assert(
      matched.status === "matched" && matched.submission.id === 101,
      "Handle Verify",
      "Accepts COMPILATION_ERROR on the assigned problem within the window"
    );

    const wrongProblem = matchVerificationSubmission(
      [
        {
          id: 102,
          contestId: 71,
          creationTimeSeconds: 1_700_000_045,
          problem: { contestId: 71, index: "A", name: "Way Too Long Words", tags: [] },
          verdict: "COMPILATION_ERROR",
        },
      ],
      challenge
    );
    assert(
      wrongProblem.status === "not_found",
      "Handle Verify",
      "Ignores submissions to a different problem"
    );

    const tooOld = matchVerificationSubmission(
      [
        {
          id: 103,
          contestId: 4,
          creationTimeSeconds: 1_699_999_000,
          problem: { contestId: 4, index: "A", name: "Watermelon", tags: [] },
          verdict: "COMPILATION_ERROR",
        },
      ],
      challenge
    );
    assert(
      tooOld.status === "not_found",
      "Handle Verify",
      "Ignores old COMPILATION_ERROR submissions from before the challenge started"
    );

    const wrongVerdict = matchVerificationSubmission(
      [
        {
          id: 104,
          contestId: 4,
          creationTimeSeconds: 1_700_000_050,
          problem: { contestId: 4, index: "A", name: "Watermelon", tags: [] },
          verdict: "WRONG_ANSWER",
        },
      ],
      challenge
    );
    assert(
      wrongVerdict.status === "wrong_verdict",
      "Handle Verify",
      "Reports non-CE verdicts clearly instead of passing verification"
    );

    const testing = matchVerificationSubmission(
      [
        {
          id: 105,
          contestId: 4,
          creationTimeSeconds: 1_700_000_055,
          problem: { contestId: 4, index: "A", name: "Watermelon", tags: [] },
          verdict: "TESTING",
        },
      ],
      challenge
    );
    assert(
      testing.status === "testing",
      "Handle Verify",
      "Detects submissions still being judged on Codeforces"
    );
  }

  // =========================================================================
  // Suite 9: Solve Streak & Real Achievement Badges
  // =========================================================================
  console.log("Suite 9: Solve Streak & Real Achievement Badges");
  {
    const now = new Date("2026-12-19T12:00:00Z"); // 14:00 Cairo (UTC+2)

    const emptyStreak = computeSolveStreak([], now);
    assert(
      emptyStreak.currentStreak === 0 && emptyStreak.longestStreak === 0 && !emptyStreak.solvedToday,
      "Achievements",
      "Empty solve history produces zero streak"
    );

    const activeSolves = [
      { solvedAt: new Date("2026-12-19T09:00:00Z") }, // Dec 19 Cairo
      { solvedAt: new Date("2026-12-19T10:00:00Z") }, // duplicate day ignored
      { solvedAt: new Date("2026-12-18T15:00:00Z") }, // Dec 18 Cairo
      { solvedAt: new Date("2026-12-17T20:00:00Z") }, // Dec 17 Cairo
      { solvedAt: new Date("2026-12-10T10:00:00Z") }, // gap
    ];
    const activeStreak = computeSolveStreak(activeSolves, now);
    assert(
      activeStreak.currentStreak === 3 &&
        activeStreak.longestStreak === 3 &&
        activeStreak.solvedToday &&
        activeStreak.activeDays === 4,
      "Achievements",
      "Counts consecutive Cairo lab days and deduplicates same-day solves"
    );

    // Yesterday grace window keeps streak alive before today's first solve
    const graceSolves = [
      { solvedAt: new Date("2026-12-18T12:00:00Z") },
      { solvedAt: new Date("2026-12-17T12:00:00Z") },
    ];
    const graceStreak = computeSolveStreak(graceSolves, now);
    assert(
      graceStreak.currentStreak === 2 && !graceStreak.solvedToday,
      "Achievements",
      "Preserves an active streak through yesterday's grace window"
    );

    // Night owl detection uses Cairo civil time (00:30 Cairo = 22:30Z previous UTC day in winter)
    const nightSolves = [{ solvedAt: new Date("2026-12-18T22:30:00Z") }];
    const badges = computeAchievementBadges({
      solves: nightSolves,
      streak: computeSolveStreak(nightSolves, now),
      isHandleVerified: true,
      attendedSessions: 4,
      completedSheets: 1,
      puzzlesSolved: 2,
      communityRank: 2,
    });
    const badgeIds = badges.map((b) => b.id);
    assert(
      badgeIds.includes("top_3") &&
        badgeIds.includes("first_solve") &&
        badgeIds.includes("sheet_crusher") &&
        badgeIds.includes("iron_attendance") &&
        badgeIds.includes("puzzle_mind") &&
        badgeIds.includes("night_owl") &&
        badgeIds.includes("cf_verified"),
      "Achievements",
      "Awards every earned badge strictly from real activity facts"
    );

    const blankBadges = computeAchievementBadges({
      solves: [],
      streak: emptyStreak,
      isHandleVerified: false,
      attendedSessions: 0,
      completedSheets: 0,
      puzzlesSolved: 0,
      communityRank: 20,
    });
    assert(
      blankBadges.length === 0,
      "Achievements",
      "Unqualified account earns zero badges (nothing fabricated)"
    );

    const undated = computeAchievementBadges({
      solves: [],
      streak: emptyStreak,
      isHandleVerified: true,
      attendedSessions: 0,
      completedSheets: 0,
      puzzlesSolved: 0,
      communityRank: 1,
    });
    assert(
      undated.length === 2 && undated.every((badge) => badge.earnedOn === null),
      "Achievements",
      "A badge with no record of its day carries no date"
    );

    const duelBadges1 = computeAchievementBadges({
      solves: [],
      streak: emptyStreak,
      isHandleVerified: false,
      attendedSessions: 0,
      completedSheets: 0,
      puzzlesSolved: 0,
      communityRank: null,
      duelWins: 1,
      timestamps: { firstDuelWinAt: new Date("2026-12-19T14:00:00Z") },
    });
    const duelBadges5 = computeAchievementBadges({
      solves: [],
      streak: emptyStreak,
      isHandleVerified: false,
      attendedSessions: 0,
      completedSheets: 0,
      puzzlesSolved: 0,
      communityRank: null,
      duelWins: 5,
      timestamps: {
        firstDuelWinAt: new Date("2026-12-19T14:00:00Z"),
        fifthDuelWinAt: new Date("2026-12-20T14:00:00Z"),
      },
    });
    assert(
      duelBadges1.map((b) => b.id).join(",") === "duel_victor" &&
        duelBadges1[0].earnedOn === "2026-12-19" &&
        duelBadges5.some((b) => b.id === "duel_victor") &&
        duelBadges5.some((b) => b.id === "duel_gladiator" && b.earnedOn === "2026-12-20"),
      "Achievements",
      "Awards Duel Victor (1+ win) and Arena Gladiator (5+ wins) from real duel victories"
    );

    const missingMedals = computeAchievementCatalog({
      solves: [],
      streak: emptyStreak,
      isHandleVerified: false,
      attendedSessions: 0,
      completedSheets: 0,
      puzzlesSolved: 0,
      communityRank: null,
    }).flatMap((b) =>
      ["small", "large", "loop"]
        .map((file) => `public/images/stickers/${b.shape}-${file}.webp`)
        .filter((file) => !existsSync(join(process.cwd(), file)))
    );
    assert(missingMedals.length === 0, "Achievements", `Every sticker has its three pictures ${missingMedals.join(" ")}`.trim());
  }

  // Suite 9b: Standings
  {
    const board = [
      { id: "d", totalXp: 175 },
      { id: "a", totalXp: 215 },
      { id: "c", totalXp: 175 },
      { id: "e", totalXp: 170 },
      { id: "b", totalXp: 190 },
      { id: "new", totalXp: 0 },
    ];
    const places = placesByXp(board);
    assert(
      ["a", "b", "c", "d", "e"].map((id) => places.get(id)).join() === "1,2,3,3,5" &&
        communityRank(board, "d") === 3 &&
        communityRank(board, "new") === null,
      "Standings",
      "Equal XP shares one place, and nobody is placed before earning XP"
    );
    // 2026-12-26 is a Saturday; Cairo is two hours ahead of UTC in winter.
    assert(
      labWeekStart(new Date("2026-12-25T21:59:59Z")) === "2026-12-19" &&
        labWeekStart(new Date("2026-12-25T22:00:00Z")) === "2026-12-26" &&
        labWeekStart(new Date("2027-01-01T12:00:00Z")) === "2026-12-26",
      "Standings",
      "The lab week opens on Saturday at Cairo midnight"
    );
  }

  // =========================================================================
  // Suite 10: 1v1 Codeforces Duels (Picker & Verdict Evaluator)
  // =========================================================================
  console.log("Suite 10: 1v1 Codeforces Duels");
  {
    const pool = [
      { contestId: 1900, index: "A", name: "Cover in Water", rating: 800, tags: ["greedy"] },
      { contestId: 1901, index: "A", name: "Line Trip", rating: 900, tags: ["math"] },
      { contestId: 1902, index: "B", name: "Getting Points", rating: 1000, tags: ["binary search"] },
      { contestId: 1903, index: "A", name: "Halloumi Boxes", rating: 800, tags: ["sortings"] },
      { contestId: 1904, index: "C", name: "Special Problem", rating: 900, tags: ["*special"] },
    ];
    const solved = new Set<string>(["1900A"]);

    const sprintPick = pickDuelProblems(pool, solved, {
      problemCount: 1,
      ratingMin: 800,
      ratingMax: 1000,
      rng: () => 0.1,
    });
    assert(
      sprintPick.length === 1 &&
        sprintPick[0].problemId !== "1900A" &&
        sprintPick[0].problemId !== "1904C" &&
        sprintPick[0].points === 100,
      "Duels",
      "One pick is an unsolved, non-special problem worth 100 pts"
    );

    const lockoutPick = pickDuelProblems(pool, solved, {
      problemCount: 3,
      ratingMin: 800,
      ratingMax: 1000,
      rng: () => 0.25,
    });
    assert(
      lockoutPick.length === 3 &&
        lockoutPick.map((p) => p.points).join(",") === "100,200,300" &&
        (lockoutPick[0].rating ?? 0) <= (lockoutPick[1].rating ?? 0) &&
        (lockoutPick[1].rating ?? 0) <= (lockoutPick[2].rating ?? 0),
      "Duels",
      "Three picks are unsolved problems sorted ascending with 100/200/300 pts"
    );

    const tagPick = pickDuelProblems(pool, solved, {
      problemCount: 2,
      ratingMin: 800,
      ratingMax: 1000,
      tags: ["math", "binary search"],
      rng: () => 0.2,
    });
    assert(
      tagPick.length === 2 &&
        tagPick.map((p) => p.points).join(",") === "100,200" &&
        tagPick.every((p) => p.problemId === "1901A" || p.problemId === "1902B"),
      "Duels",
      "Custom problemCount and topic tags filter picks matching unsolved problems with scaled points"
    );

    const left = (filter: Partial<Parameters<typeof eligibleProblems>[2]>) =>
      eligibleProblems(pool, solved, { ratingMin: 800, ratingMax: 1000, ...filter })
        .map((p) => p.contestId)
        .join();
    assert(
      left({}) === "1901,1902,1903" &&
        left({ avoidTags: ["math"] }) === "1902,1903" &&
        left({ tags: ["math", "sortings"], avoidTags: ["sortings"] }) === "1901" &&
        left({ contests: new Set([1902, 1903]) }) === "1902,1903" &&
        left({ ratingMin: 900, ratingMax: 900 }) === "1901",
      "Duels",
      "Avoided tags, the year's contests and the rating range all narrow the pool"
    );

    const cancelRoute = readFileSync(join(process.cwd(), "src/app/api/duels/[id]/cancel/route.ts"), "utf8");
    assert(
      cancelRoute.includes('status: winnerId ? "COMPLETED" : "CANCELLED", winnerId') &&
        cancelRoute.includes("moveDuelRatings(tx") &&
        cancelRoute.includes("body?.forfeit !== true"),
      "Duels",
      "Leaving a running duel is a loss, and only when the player knew it was running"
    );
    const finished = {
      mode: "LOCKOUT" as const,
      challengerId: "a",
      winnerId: "a" as string | null,
      challengerScore: 200,
      opponentScore: 100,
      endsAt: "2026-12-26T12:45:00Z",
      completedAt: "2026-12-26T12:20:00Z",
      problems: [
        { points: 100, solvedById: "b" as string | null },
        { points: 200, solvedById: "a" as string | null },
        { points: 300, solvedById: null as string | null },
      ],
    };
    const late = { ...finished, completedAt: "2026-12-26T12:45:02Z" };
    assert(
      duelEnding(finished) === "forfeit" &&
        duelEnding({ ...finished, challengerScore: 0 }) === "forfeit" &&
        duelEnding(late) === "time" &&
        duelEnding({ ...late, winnerId: null, challengerScore: 100 }) === "time" &&
        duelEnding({ ...finished, challengerScore: 500 }) === "points" &&
        duelEnding({
          ...finished,
          mode: "SPRINT",
          problems: finished.problems.map((p) => ({ ...p, solvedById: "a" })),
        }) === "points",
      "Duels",
      "A result says whether it was won on points, by the clock or because the rival left"
    );

    const { computeDuelElo, getDuelRankTier, nextDuelRankTier } = await import("../src/lib/duel-rank");
    const evenMatch = computeDuelElo({ challengerRating: null, opponentRating: null, outcome: 1 });
    assert(
      evenMatch.challengerAfter === 1216 &&
        evenMatch.opponentAfter === 1184 &&
        evenMatch.challengerDelta === 16 &&
        evenMatch.opponentDelta === -16,
      "Duel Rank",
      "Even first match starts at 1200 and applies zero-sum K=32 Elo (+16 / -16)"
    );

    const upsetMatch = computeDuelElo({ challengerRating: 1100, opponentRating: 1500, outcome: 1 });
    assert(
      upsetMatch.challengerDelta >= 28 && upsetMatch.opponentDelta === -upsetMatch.challengerDelta,
      "Duel Rank",
      "Upset victory against higher-rated opponent awards a larger Elo gain"
    );

    const floorMatch = computeDuelElo({ challengerRating: 805, opponentRating: 805, outcome: 0 });
    assert(
      floorMatch.challengerAfter === 800,
      "Duel Rank",
      "Duel Elo never drops below the 800 floor"
    );

    assert(
      getDuelRankTier(null).id === "unranked" &&
        getDuelRankTier(1050).name === "Challenger" &&
        getDuelRankTier(1216).name === "Contender" &&
        getDuelRankTier(1350).name === "Tactician" &&
        getDuelRankTier(1550).name === "Vanguard" &&
        getDuelRankTier(1750).name === "Gladiator" &&
        getDuelRankTier(1950).name === "Champion" &&
        getDuelRankTier(2150).name === "Legend",
      "Duel Rank",
      "Maps every Arena rating boundary to its custom rank tier name"
    );
    assert(
      nextDuelRankTier(1200)?.name === "Tactician" &&
        nextDuelRankTier(1299)?.name === "Tactician" &&
        nextDuelRankTier(1300)?.name === "Vanguard" &&
        nextDuelRankTier(2100) === null &&
        nextDuelRankTier(null) === null,
      "Duel Rank",
      "Names the next tier, and none at the top or before the first duel"
    );
  }

  // Two seasons side by side: whose sheets are whose, and from when
  console.log("\nSuite: Seasons");
  {
    const seen = (squad: { name: string; campLevel: number | null } | null, previousLevel: number | null, started: boolean) =>
      scopeOf({ squad, previousLevel }, started).map((part) => `${part.camp ? "camp" : "old"}${part.level}`).join(" ");
    const campGroup = { name: "Lvl 2 Winter Camp", campLevel: 2 };
    assert(
      seen(campGroup, 1, false) === "old1" && seen(campGroup, 1, true) === "camp2 old1",
      "Season",
      "A camp member keeps the old sheets of the old level, and gets the camp's on its first day"
    );
    assert(
      seen(campGroup, null, true) === "camp2 old2" && seen({ ...campGroup, name: "Renamed" }, null, true) === "camp2 old2",
      "Season",
      "A newcomer sees the older sheets of the camp level, whatever the group is called"
    );
    assert(
      seen({ name: "Lvl 1 Saturday", campLevel: null }, null, true) === "old1" &&
        seen({ name: "Friends", campLevel: null }, null, true) === "" &&
        seen(null, 1, true) === "",
      "Season",
      "Whoever is not in a camp group never sees its sheets, and no group means no sheets"
    );
  }

  // Camp registration: when it is open, what a request says, and who may ask for Level 2
  console.log("\nSuite: Camp registration");
  {
    const settings: CampSettings = { ...NEW_CAMP_SETTINGS, open: true, closesOn: "2027-01-14" };
    assert(
      isCampOpen(settings, new Date("2027-01-14T21:59:00Z")) && !isCampOpen(settings, new Date("2027-01-14T22:00:00Z")),
      "Camp",
      "Registration closes at the Cairo midnight that ends the last day"
    );
    assert(
      !isCampOpen(null) && !isCampOpen({ ...settings, open: false }, new Date("2027-01-01T00:00:00Z")),
      "Camp",
      "Registration that was never opened, or was switched off, is closed"
    );
    assert(
      !campSettingsSchema.safeParse({ ...settings, closesOn: null }).success &&
        !campSettingsSchema.safeParse({ ...settings, chats: { level1: "https://evil.example/whatsapp.com", level2: "" } }).success &&
        !campSettingsSchema.safeParse({ ...settings, chats: { level1: "javascript:alert(1)//whatsapp.com", level2: "" } }).success &&
        campSettingsSchema.safeParse({ ...settings, chats: { level1: "https://chat.whatsapp.com/abc", level2: "" } }).success,
      "Camp",
      "Opening needs a last day, and a chat link leads to WhatsApp only"
    );
    // The bell's reminders: one at a time, and only for whoever still has something to send.
    const opened = withOpening(settings, null, new Date("2027-01-02T10:00:00Z"));
    const told = (at: string, request: Parameters<typeof campReminder>[1] = null, from = opened) =>
      campReminder(from, request, new Date(at))?.id ?? "";
    assert(
      told("2027-01-03T10:00:00Z") === "open-2027-01-14" &&
        told("2027-01-11T21:59:00Z") === "open-2027-01-14" &&
        told("2027-01-11T22:00:00Z") === "soon-2027-01-14" &&
        told("2027-01-13T22:00:00Z") === "last-2027-01-14" &&
        told("2027-01-14T22:00:00Z") === "",
      "Camp",
      "The bell reminds when registration opens, in its last three days and on its last day, Cairo time"
    );
    assert(
      told("2027-01-13T23:00:00Z", "PENDING") === "" &&
        told("2027-01-13T23:00:00Z", "ACCEPTED") === "" &&
        told("2027-01-03T10:00:00Z", "REJECTED") === "" &&
        told("2027-01-13T23:00:00Z", "REJECTED") === "last-2027-01-14",
      "Camp",
      "Whoever sent a request is left alone, and a rejected one is reminded before the end only"
    );
    assert(
      ["open", "soon", "last"].every((stage) => NOTIFICATION_KEY.test(`camp:${stage}-2027-01-14`)),
      "Camp",
      "A reminder can be dismissed like any other row"
    );
    const edited = withOpening({ ...settings, openedAt: "2020-01-01T00:00:00Z" }, opened, new Date("2027-01-05T10:00:00Z"));
    const reopened = withOpening(settings, { ...opened, open: false }, new Date("2027-01-05T10:00:00Z"));
    assert(
      edited.openedAt === opened.openedAt &&
        reopened.openedAt === "2027-01-05T10:00:00.000Z" &&
        withOpening({ ...settings, open: false }, opened).openedAt === undefined,
      "Camp",
      "The opening moment is the server's own, and an edit does not move it"
    );
    assert(parseCampSettings("{broken") === null && parseCampSettings(null) === null, "Camp", "Unreadable settings mean closed");

    const typed = ["01012345678", "+20 101 234 5678", "0020-1012345678", "201012345678", "٠١٠١٢٣٤٥٦٧٨"];
    assert(
      typed.every((number) => whatsappNumber(number) === "+201012345678"),
      "Camp",
      "One Egyptian number has one form, however it is typed"
    );
    assert(
      ["0101234567", "+2010123456", "01912345678", "12345", "call me", ""].every((n) => whatsappNumber(n) === null) &&
        whatsappNumber("+966 50 123 4567") === "+966501234567",
      "Camp",
      "A number with a digit missing is refused, a foreign one is kept"
    );

    const request = { name: "Omar Ali Hassan", university: "AASTMT Aswan", studyYear: "Year 1", whatsapp: "01012345678", level: 1 };
    assert(
      campRequestSchema.safeParse(request).success &&
        campRequestSchema.safeParse({ ...request, name: "عمر علي حسن" }).success &&
        !campRequestSchema.safeParse({ ...request, name: "Omar Ali" }).success &&
        !campRequestSchema.safeParse({ ...request, level: 0 }).success &&
        !campRequestSchema.safeParse({ ...request, studyYear: "Year 9" }).success,
      "Camp",
      "A request carries three names, a known year and Level 1 or 2"
    );

    const rules = settings.level2;
    const solved = (one: number, two: number) => ({ 1: one, 2: two });
    assert(
      checkLevel2(1, solved(39, 0), rules).met === false &&
        checkLevel2(1, solved(40, 0), rules).met === true &&
        checkLevel2(2, solved(90, 4), rules).met === false &&
        checkLevel2(2, solved(0, 5), rules).met === true &&
        checkLevel2(null, solved(0, 0), rules).met === null,
      "Camp",
      "Level 2 asks 40 problems of a Level 1 trainee, 5 of a Level 2 one, and a coach about anybody new"
    );
  }
}

async function runDatabaseSuites() {
  const testHash = await bcrypt.hash("Password123!", 10);

  // 3. Database Layer Suite — proves the client really talks to Postgres
  console.log("Suite 3: Database Models & Postgres Integration");
  {
    const live = await prisma.$queryRaw`SELECT 1 AS ok`;
    assert(Array.isArray(live) && (live as any[])[0]?.ok === 1, "Prisma", "Connected to a real database");

    const stamp = Date.now();
    const createdUser = await prisma.user.create({
      data: {
        username: `test_runner_${stamp}`,
        name: "Test Runner Trainee",
        email: `test_runner_${stamp}@icpc-aast.com`,
        passwordHash: testHash,
        role: Role.TRAINEE,
      },
    });
    createdUserIds.push(createdUser.id);
    assert(createdUser.id.length > 0, "Prisma", "Creates new user entity");

    // Task progress needs an existing Task row; skip honestly when the
    // deployment has no sheet tasks configured yet.
    const anyTask = await prisma.task.findFirst({ include: { sheet: true } });
    if (anyTask) {
      const progress = await prisma.taskProgress.upsert({
        where: { userId_taskId: { userId: createdUser.id, taskId: anyTask.id } },
        create: { userId: createdUser.id, taskId: anyTask.id, isCompleted: true, completedAt: new Date() },
        update: { isCompleted: true, completedAt: new Date() },
      });
      assert(progress.isCompleted === true, "Prisma", "Upserts and tracks task completion progress");
      assert(anyTask.sheet !== null, "Prisma", "Task query includes sheet relation");
    } else {
      skip("Task progress upsert", "no Task rows in this database");
    }

    // PlatformHandle enforces @@unique([platform, handle]) — a handle unique per
    // run keeps the suite re-runnable against a real database.
    const testHandle = `TouristTest_${stamp}`;
    const handleRecord = await prisma.platformHandle.create({
      data: {
        userId: createdUser.id,
        platform: Platform.CODEFORCES,
        handle: testHandle,
        currentRating: 3800,
        maxRating: 3900,
      },
    });
    assert(handleRecord.handle === testHandle, "Prisma", "Links Codeforces platform handle");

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
    assert(batchResult.count === 2, "Prisma", "Batch inserts AC submissions");

    const userSubs = await prisma.submission.findMany({
      where: { userId: createdUser.id, platform: Platform.CODEFORCES },
    });
    assert(userSubs.length === 2, "Prisma", "Retrieves tracked submissions for user");

    const scoreboardUsers = await prisma.user.findMany({
      where: traineeWhere(),
      select: {
        id: true,
        name: true,
        squadId: true,
        platformHandles: {
          where: { platform: Platform.CODEFORCES },
          select: { handle: true, currentRating: true, maxRating: true },
        },
        _count: { select: { submissions: true } },
      },
    });
    assert(scoreboardUsers.length > 0, "Prisma", "Scoreboard query aggregates trainees with counts");

    // Read-only against the live data: a staff account the owner placed in a
    // training group must be inside the population the query above returns.
    const staffWithGroup = await prisma.user.findFirst({
      where: { role: { in: STAFF_ROLES as Role[] }, squadId: { not: null } },
      select: { id: true, role: true },
    });
    if (staffWithGroup) {
      assert(
        scoreboardUsers.some((u) => u.id === staffWithGroup.id),
        "Trainee Population",
        "The standings query really counts a staff account that trains in a group"
      );
    } else {
      skip("Staff account counted as a trainee", "no staff account is in a training group yet");
    }
  }

  // 3b. Signing in: whose account a name opens, and what a new password forgives
  console.log("\nSuite 3b: Sign-in");
  {
    const stamp = Date.now();
    const make = (username: string) =>
      prisma.user.create({
        data: { username, name: username, email: `${username}@icpc-aast.com`, passwordHash: testHash, role: Role.TRAINEE },
      });
    const lookalike = await make(`signXin${stamp}`);
    const owner = await make(`sign_in${stamp}`);
    createdUserIds.push(lookalike.id, owner.id);

    const { authorize } = (authOptions.providers[0] as any).options;
    const signIn = (username: string, password: string) =>
      authorize({ username, password }, { headers: { "x-forwarded-for": `10.0.0.${stamp % 250}` } });

    assert(
      (await signIn(owner.username.toUpperCase(), "Password123!"))?.id === owner.id,
      "Sign-in",
      "A name with an underscore opens its own account, whatever the capitals"
    );
    assert(
      (await signIn(`sign%${stamp}`, "Password123!")) === null &&
        (await signIn(`sign_i_${stamp}`, "Password123!")) === null,
      "Sign-in",
      "A pattern is not a name: % and _ match nothing but themselves"
    );

    const guesses = await Promise.allSettled(Array.from({ length: 21 }, () => signIn(owner.username, "wrong")));
    assert(
      guesses.filter((g) => g.status === "rejected").length === 1,
      "Sign-in",
      "Twenty wrong passwords from one address pause it"
    );
    await prisma.user.update({ where: { id: owner.id }, data: { passwordHash: await bcrypt.hash("Changed123!", 10) } });
    assert(
      (await signIn(owner.username, "Changed123!"))?.id === owner.id,
      "Sign-in",
      "A new password opens the door at once, even from the paused address"
    );
  }

  // 4. XP Engine: sheet awards — idempotency, manual ticks, completion bonus, two at once
  console.log("\nSuite 4: XP Engine Sheet Awards");
  {
    const uid = `xp_${Date.now()}`;
    const xpUser = await prisma.user.create({
      data: {
        username: uid,
        name: "Sheet XP Test Trainee",
        email: `${uid}@icpc-aast.com`,
        passwordHash: testHash,
        role: Role.TRAINEE,
      },
    });
    createdUserIds.push(xpUser.id);

    const link = await prisma.platformHandle.create({
      data: { userId: xpUser.id, platform: Platform.CODEFORCES, handle: uid },
    });
    const makeSheet = (title: string, tasks: { title: string; problemUrl: string; platform: Platform }[]) =>
      prisma.sheet.create({
        data: { title, level: 1, createdById: xpUser.id, tasks: { create: tasks } },
        include: { tasks: true },
      });
    const problem = { title: "To My Critics", problemUrl: "https://codeforces.com/problemset/problem/1850/A", platform: Platform.CODEFORCES };
    const byHand = (title: string) => ({ title, problemUrl: "https://vjudge.net/problem/x", platform: Platform.VJUDGE });

    const synced = await makeSheet("Synced Sheet", [problem]);
    const mixed = await makeSheet("Mixed Sheet", [problem, byHand("Read the editorial"), byHand("Write it again")]);
    const empty = await makeSheet("Empty Sheet", []);
    const unreadable = await makeSheet("Unreadable Sheet", [{ ...problem, problemUrl: "https://codeforces.com/blog/entry/1" }]);
    const sheets = [synced, mixed, empty, unreadable];
    const finish = (ids = sheets.map((sheet) => sheet.id)) =>
      prisma.$transaction((tx) => awardFinishedSheetsTx(tx, xpUser.id, ids));
    const tick = (title: string, isCompleted: boolean) =>
      prisma.$transaction(async (tx) => {
        const task = mixed.tasks.find((t) => t.title === title)!;
        const paid = await markSheetTaskTx(tx, {
          userId: xpUser.id,
          sheetId: mixed.id,
          sheetTitle: mixed.title,
          camp: mixed.camp,
          taskId: task.id,
          taskTitle: task.title,
          isCompleted,
        });
        return paid + (await awardFinishedSheetsTx(tx, xpUser.id, [mixed.id]));
      });

    try {
      const solve = () =>
        prisma.$transaction((tx) =>
          awardSheetProblemSolveTx(tx, {
            userId: xpUser.id,
            sheetId: synced.id,
            sheetTitle: synced.title,
            camp: synced.camp,
            problemId: "1850A",
            problemName: "To My Critics",
          })
        );
      assert((await finish()) === 0, "XP Engine", "A sheet nobody solved, an empty one and an unreadable one pay no bonus");
      assert((await solve()) === 10 && (await solve()) === 0, "XP Engine", "A synced solve pays once, however often it is synced");

      await prisma.submission.create({
        data: {
          userId: xpUser.id,
          platformHandleId: link.id,
          platform: Platform.CODEFORCES,
          problemId: "1850A",
          problemName: "To My Critics",
          verdict: SubmissionVerdict.AC,
          solvedAt: new Date(),
        },
      });
      const atOnce = await Promise.all([finish(), finish(), finish()]);
      assert(
        atOnce.reduce((sum, xp) => sum + xp, 0) === 50 && (await finish()) === 0,
        "XP Engine",
        `Three syncs side by side pay the finished sheet once (got ${atOnce.join(", ")})`
      );

      assert((await tick("Read the editorial", true)) === 10, "XP Engine", "A coach's tick pays the regular sheet XP");
      assert((await tick("Read the editorial", true)) === 0, "XP Engine", "Repeating the same tick pays nothing");
      assert((await tick("Read the editorial", false)) === -10, "XP Engine", "Un-ticking takes the XP back");

      const lastTwo = await Promise.all([tick("Read the editorial", true), tick("Write it again", true)]);
      assert(
        lastTwo.reduce((sum, xp) => sum + xp, 0) === 10 + 10 + 50,
        "XP Engine",
        `Two coaches ticking the last two tasks at once still finish the sheet (got ${lastTwo.join(", ")})`
      );
      const twice = await Promise.all([tick("Write it again", true), tick("Write it again", true)]);
      assert(twice.every((xp) => xp === 0), "XP Engine", "A double press on a paid tick pays nothing");
      await tick("Write it again", false);
      const again = await Promise.all([tick("Write it again", true), tick("Write it again", true)]);
      assert(
        again.reduce((sum, xp) => sum + xp, 0) === 10,
        "XP Engine",
        `A double press on a fresh tick pays it once, and the bonus never repeats (got ${again.join(", ")})`
      );

      const later = await makeSheet("Made Of Old Solves", [problem]);
      sheets.push(later);
      assert((await finish()) === 50, "XP Engine", "A sheet made of problems solved long ago pays its bonus too");

      const paid = async (where: Prisma.XpTransactionWhereInput | undefined) =>
        (await prisma.xpTransaction.aggregate({ where: { userId: xpUser.id, ...where }, _sum: { amount: true } }))._sum.amount ?? 0;
      const total = await paid(undefined);
      const started = new Date(Date.now() - 86_400_000);
      const notYet = new Date(Date.now() + 86_400_000);
      assert(
        (await paid(boardXp("winter", started, null))) === 0 &&
          (await paid(boardXp("week", started, started))) === 0 &&
          (await paid(boardXp("previous", notYet, null))) === total &&
          (await paid(boardXp("week", notYet, started))) === total &&
          (await prisma.user.findUniqueOrThrow({ where: { id: xpUser.id } })).totalXp === total,
        "Season",
        "An old sheet pays its season's board until the camp starts, and only the total after"
      );

      await prisma.$transaction((tx) => moveSheetXpTx(tx, later.id, true));
      assert(
        (await paid(boardXp("winter", started, null))) === 50 && (await paid(undefined)) === total,
        "Season",
        "A sheet moved into the camp brings the XP it paid, and only its own"
      );
    } finally {
      await prisma.sheet.deleteMany({ where: { id: { in: sheets.map((sheet) => sheet.id) } } });
    }

    const ledger = await prisma.xpTransaction.findMany({ where: { userId: xpUser.id } });
    const refreshed = await prisma.user.findUnique({ where: { id: xpUser.id }, select: { totalXp: true } });
    assert(
      refreshed?.totalXp === 3 * 10 + 3 * 50 && ledger.reduce((sum, row) => sum + row.amount, 0) === refreshed.totalXp,
      "XP Engine",
      `totalXp equals the ledger exactly (got ${refreshed?.totalXp})`
    );
  }

  // 5. Attendance XP (one flat tier) and admin manual adjustments
  console.log("\nSuite 5: Attendance XP & Manual Adjustments");
  {
    const uid = `att_${Date.now()}`;
    const attUser = await prisma.user.create({
      data: {
        username: uid,
        name: "Attendance XP Test Trainee",
        email: `${uid}@icpc-aast.com`,
        passwordHash: testHash,
        role: Role.TRAINEE,
      },
    });
    createdUserIds.push(attUser.id);

    const session = await prisma.communitySession.create({
      data: {
        title: "Attendance Test Session",
        date: new Date(),
        instructorId: attUser.id,
      },
    });

    // The ledger is the truth, so each step below reads the rows back from the
    // database instead of trusting whatever the writer echoed.
    const ledger = () =>
      prisma.xpTransaction.findMany({
        where: { userId: attUser.id, reason: { contains: `[${session.id}]` } },
        select: { amount: true, type: true },
        orderBy: { createdAt: "asc" },
      });

    try {
      const { saved: awarded, failed: awardFailures } = await processSessionAttendanceBatch({
        sessionId: session.id,
        sessionTitle: session.title,
        records: [{ userId: attUser.id, present: true }],
      });
      const afterAward = await ledger();
      assert(
        awardFailures.length === 0 &&
          awarded[0].delta === 30 &&
          afterAward.length === 1 &&
          afterAward[0].amount === 30 &&
          afterAward[0].type === "ATTENDANCE_SESSION",
        "Attendance XP",
        "Present trainee earns one +30 attendance award"
      );

      const { saved: resaved } = await processSessionAttendanceBatch({
        sessionId: session.id,
        sessionTitle: session.title,
        records: [{ userId: attUser.id, present: true }],
      });
      assert(
        resaved[0].delta === 0 && (await ledger()).length === 1,
        "Attendance XP",
        "Saving the same attendance again awards nothing"
      );

      const { saved: reversed } = await processSessionAttendanceBatch({
        sessionId: session.id,
        sessionTitle: session.title,
        records: [{ userId: attUser.id, present: false }],
      });
      const afterReverse = await ledger();
      assert(
        reversed[0].delta === -30 &&
          afterReverse.length === 2 &&
          afterReverse[1].amount === -30 &&
          afterReverse[1].type === "ATTENDANCE_SESSION",
        "Attendance XP",
        "Un-marking attendance takes the +30 back, as attendance XP"
      );

      // Two staff members open the same empty list; the first marks this trainee, the second
      // marks nobody and saves after them.
      const opened = new Set<string>();
      for (const ticked of [new Set([attUser.id]), new Set<string>()]) {
        await processSessionAttendanceBatch({
          sessionId: session.id,
          sessionTitle: session.title,
          records: attendanceRecords([attUser.id], (id) => ticked.has(id), (id) => opened.has(id)),
        });
      }
      const kept = await prisma.attendance.findMany({ where: { sessionId: session.id } });
      assert(
        kept.length === 1 && kept[0].present && (await ledger()).length === 3,
        "Attendance XP",
        "A list opened earlier does not take back what a colleague saved meanwhile"
      );
      await prisma.attendance.deleteMany({ where: { sessionId: session.id } });
      await prisma.xpTransaction.deleteMany({ where: { userId: attUser.id, amount: 30 } });
      await processSessionAttendanceBatch({
        sessionId: session.id,
        sessionTitle: session.title,
        records: [{ userId: attUser.id }],
      });
      const noted = await prisma.attendance.findMany({ where: { sessionId: session.id } });
      assert(
        noted.length === 1 && !noted[0].present && (await ledger()).length === 1,
        "Attendance XP",
        "A listed trainee nobody ticked is noted as absent, for no XP"
      );

      const bootcamp = await prisma.communitySession.update({
        where: { id: session.id },
        data: { isBootcamp: true },
        select: { id: true },
      });
      const { saved: bootcampAward } = await processSessionAttendanceBatch({
        sessionId: bootcamp.id,
        sessionTitle: session.title,
        records: [{ userId: attUser.id, present: true }],
        isBootcamp: true,
      });
      const afterBootcampAward = await ledger();
      assert(
        bootcampAward[0].delta === 50 &&
          afterBootcampAward.length === 2 &&
          afterBootcampAward[1].amount === 50 &&
          afterBootcampAward[1].type === "ATTENDANCE_BOOTCAMP",
        "Attendance XP",
        "A bootcamp session pays the +50 tier"
      );

      const { user: afterBootcamp } = await executeXpTransaction({
        userId: attUser.id,
        amount: -1000,
        type: "MANUAL_ADJUSTMENT",
        reason: "Test: oversized manual take-back",
      });
      assert(
        afterBootcamp.totalXp === 0,
        "Manual XP",
        `A manual take-back never drives totalXp below zero (got ${afterBootcamp.totalXp})`
      );
    } finally {
      await prisma.attendance.deleteMany({ where: { sessionId: session.id } });
      await prisma.communitySession.delete({ where: { id: session.id } });
    }

    // A day long before the community existed, so no real session can be on it.
    const day = "2001-02-03";
    const onThatDay = { date: { gte: labDayRangeUtc(day).start, lt: labDayRangeUtc(day).end } };
    try {
      const looked = await readAttendanceDay(day);
      assert(
        looked.present.length === 0 && (await prisma.communitySession.count({ where: onThatDay })) === 0,
        "Attendance day",
        "Looking at a day opens no training session"
      );

      const [first, second] = await Promise.all([
        openSessionOfDay(day, attUser.id, "First save"),
        openSessionOfDay(day, attUser.id, "Second save"),
      ]);
      assert(
        first.id === second.id && (await prisma.communitySession.count({ where: onThatDay })) === 1,
        "Attendance day",
        "Two first saves at the same moment share one session"
      );

      await prisma.attendance.create({ data: { sessionId: first.id, userId: attUser.id, present: true } });
      const reread = await readAttendanceDay(day);
      assert(
        !looked.recorded && reread.recorded && reread.present.length === 1 && reread.present[0] === attUser.id,
        "Attendance day",
        "A saved day comes back with who was there"
      );
    } finally {
      // The attendance on it goes with it.
      await prisma.communitySession.deleteMany({ where: { ...onThatDay, instructorId: attUser.id } });
    }
  }

  console.log("\nSuite 5b: Daily Puzzle Answers");
  {
    const member = async (tag: string) => {
      const uid = `${tag}_${Date.now()}`;
      const user = await prisma.user.create({
        data: { username: uid, name: tag, email: `${uid}@icpc-aast.com`, passwordHash: testHash, role: Role.TRAINEE },
      });
      createdUserIds.push(user.id);
      return user.id;
    };
    const [clean, wrongFirst, allAtOnce] = [await member("pzl_a"), await member("pzl_b"), await member("pzl_c")];
    const options = ["O(1)", "O(n)", "O(n log n)", "O(n^2)"];
    const puzzle = await prisma.dailyPuzzle.create({
      data: {
        // A day nobody writes a puzzle for, so a real one is never in the way.
        date: `test-${Date.now()}`,
        title: "Halving",
        category: "TIME_COMPLEXITY",
        question: "?",
        options,
        correctAnswer: "O(n)",
        explanation: "!",
        xpReward: 20,
      },
    });
    const paid = async (userId: string) => {
      const [user, rows] = await Promise.all([
        prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { totalXp: true } }),
        prisma.xpTransaction.findMany({ where: { userId }, select: { amount: true } }),
      ]);
      return `${user.totalXp} in ${rows.length}`;
    };
    try {
      await answerDailyPuzzle(clean, puzzle, "O(n)");
      const again = await answerDailyPuzzle(clean, puzzle, "O(n)");
      // A wrong answer after the solve takes nothing back.
      await answerDailyPuzzle(clean, puzzle, "O(1)");
      const cleanPay = await paid(clean);
      assert(
        again.outcome === "already_solved" && cleanPay === "20 in 1",
        "Daily puzzle",
        `A first right answer pays in full, once (got ${cleanPay})`
      );

      const first = await answerDailyPuzzle(wrongFirst, puzzle, "O(1)");
      await answerDailyPuzzle(wrongFirst, puzzle, "O(n^2)");
      await answerDailyPuzzle(wrongFirst, puzzle, "O(n)");
      const halfPay = await paid(wrongFirst);
      assert(
        first.outcome === "wrong" && first.xpNow === 10 && halfPay === "10 in 1",
        "Daily puzzle",
        `After wrong answers the right one pays half (got ${halfPay})`
      );

      const answers = await Promise.all(options.map((option) => answerDailyPuzzle(allAtOnce, puzzle, option)));
      const missed = await prisma.puzzleMiss.count({ where: { puzzleId: puzzle.id, userId: allAtOnce } });
      const solved = answers.find((answer) => answer.outcome === "solved");
      const pay = await paid(allAtOnce);
      assert(
        solved?.outcome === "solved" && pay === (missed ? "10 in 1" : "20 in 1"),
        "Daily puzzle",
        `Every option sent at once pays once, and in full only when the right one was first (got ${pay}, missed ${missed})`
      );

      const hall = await Promise.all(Array.from({ length: 40 }, (_, i) => member(`pzl_hall${i}`)));
      const inOneSecond = await Promise.allSettled(hall.map((id) => answerDailyPuzzle(id, puzzle, "O(n)")));
      const saved = inOneSecond.filter((r) => r.status === "fulfilled" && r.value.outcome === "solved").length;
      const hallPay = await prisma.xpTransaction.aggregate({
        where: { userId: { in: hall } },
        _count: true,
        _sum: { amount: true },
      });
      assert(
        saved === 40 && hallPay._count === 40 && hallPay._sum.amount === 800,
        "Daily puzzle",
        `A hall of 40 answering in the same second is all saved and paid once (got ${saved} saved, ${hallPay._count} paid)`
      );
    } finally {
      await prisma.dailyPuzzle.delete({ where: { id: puzzle.id } });
    }
  }

  // One hidden character used to answer 500 wherever a text reached the database.
  console.log("\nSuite: Hidden characters");
  {
    assert(
      passwordText.safeParse("كلمة سر 🎉\nline").success && !passwordText.safeParse("secret-\ud83c").success,
      "Hidden characters",
      "A password may hold any whole character, and half an emoji is refused before it is hashed"
    );
    const when = new Date();
    const kept = storable({ name: "Omar 🎉 عمر", at: when, no: undefined, list: [1, null, Prisma.DbNull] });
    assert(
      kept.name === "Omar 🎉 عمر" && kept.at === when && "no" in kept && kept.list[2] === Prisma.DbNull,
      "Hidden characters",
      "Ordinary text, whole emoji, dates and Prisma's own values reach the database unchanged"
    );
    for (const [what, hidden] of [["A NUL", "x\0y"], ["Half an emoji", "x\ud83cy"]] as const) {
      const found = await prisma.user.findUnique({ where: { id: hidden } });
      const raw = await prisma.$queryRaw<unknown[]>`SELECT id FROM "User" WHERE id IN (${Prisma.join([hidden])})`;
      const group = await prisma.$transaction((tx) => tx.squad.create({ data: { name: `${hidden} ${Date.now()}` } }));
      await prisma.squad.delete({ where: { id: group.id } });
      assert(
        found === null && raw.length === 0 && group.name.startsWith("x\ufffdy "),
        "Hidden characters",
        `${what} finds nobody in a search and is saved as a visible mark, never an error`
      );
    }
  }

  // Camp registration against the real tables: one request each, one answer each, and the move
  console.log("\nSuite: Camp requests in the database");
  {
    const stamp = Date.now();
    const camps = await prisma.squad.findMany({ where: { campLevel: { not: null } }, select: { id: true } });
    const home = await prisma.squad.create({ data: { name: `Lvl 1 camp test ${stamp}` } });
    const make = async (key: string, squadId: string | null, isVerified = true) => {
      const user = await prisma.user.create({
        data: {
          username: `camp_${key}_${stamp}`,
          name: `Camp ${key}`,
          email: `camp_${key}_${stamp}@icpc-aast.com`,
          passwordHash: testHash,
          role: Role.TRAINEE,
          isVerified,
          cfHandle: `camp_${key}_${stamp}`,
          squadId,
        },
      });
      createdUserIds.push(user.id);
      return user.id;
    };
    const settings: CampSettings = {
      open: true,
      closesOn: "2099-01-01",
      chats: { level1: "https://chat.whatsapp.com/one", level2: "https://chat.whatsapp.com/two" },
      level2: { fromLevel1: 2, fromLevel2: 1 },
    };
    const details = { name: "Camp Test Member", university: "AASTMT", studyYear: "Year 1", whatsapp: "+201012345678" };
    const calendar = { settings, startsOn: "2099-01-05" };
    const mine = async (userId: string) => (await readCamp(userId, calendar)).me!;
    const refused = (work: Promise<unknown>) => work.then(() => false, (err) => err instanceof CampError);
    const requestOf = (userId: string) => prisma.campRegistration.findUniqueOrThrow({ where: { userId } });
    const squadOf = async (userId: string) =>
      (await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { squad: true } })).squad;

    try {
      const [member, fresh, unverified] = await Promise.all([
        make("member", home.id),
        make("fresh", null),
        make("unverified", null, false),
      ]);
      const admin = await make("admin", null);
      const notRegistered = async (userId: string) => {
        const { username } = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
        return (await listNotRegistered()).find((row) => row.username === username);
      };
      const lastDay = new Date("2099-01-01T10:00:00Z");
      const reminded = async (userId: string) => (await dueCampReminder(userId, settings, lastDay))?.stage ?? null;
      const coach = await make("coach", null);
      await prisma.user.update({ where: { id: coach }, data: { role: Role.TRAINING } });

      assert(
        (await notRegistered(member))?.group === home.name &&
          (await notRegistered(unverified))?.handleVerified === false &&
          (await notRegistered(coach)) === undefined &&
          (await reminded(member)) === "last" &&
          (await reminded(coach)) === null,
        "Camp",
        "Every trainee with no request is listed and reminded, and a coach who trains nowhere is not"
      );

      assert(
        await refused(sendCampRequest(unverified, { ...details, level: 1 }, settings)),
        "Camp",
        "Nobody registers before their handle is verified"
      );
      assert(
        await refused(sendCampRequest(member, { ...details, level: 1 }, { ...settings, open: false })),
        "Camp",
        "Nobody registers while registration is closed"
      );
      assert(
        await refused(sendCampRequest(member, { ...details, level: 2 }, settings)),
        "Camp",
        "A Level 1 trainee who solved too little cannot ask for Level 2"
      );

      const race = await Promise.allSettled(
        [1, 1, 1, 1].map((level) => sendCampRequest(member, { ...details, level }, settings))
      );
      const sent = await prisma.campRegistration.count({ where: { userId: member } });
      assert(
        sent === 1 && race.every((r) => r.status === "fulfilled" || r.reason instanceof CampError),
        "Camp",
        `Pressing send four times leaves one request (got ${sent})`
      );
      const waiting = await mine(member);
      assert(
        waiting.state === "pending" && waiting.group === null && waiting.name === "Camp Test Member",
        "Camp",
        "A waiting member sees no group and no WhatsApp link, and the full name is saved"
      );
      assert(
        (await notRegistered(member)) === undefined && (await reminded(member)) === null,
        "Camp",
        "Sending a request takes the member off the list and stops the reminders"
      );

      await sendCampRequest(fresh, { ...details, level: 2 }, settings);
      const row = (await listCampRequests(settings)).find((r) => r.name === "Camp Test Member" && r.level === 2);
      assert(row?.level2?.met === null, "Camp", "Somebody new may ask for Level 2, and the coach is told it is up to them");

      const first = await requestOf(member);
      await rejectCampRequest(first.id, "The number is wrong", admin);
      assert(
        (await mine(member)).rejectReason === "The number is wrong" &&
          (await refused(rejectCampRequest(first.id, "again", admin))),
        "Camp",
        "A rejected member reads why, and a request is answered once"
      );
      await sendCampRequest(member, { ...details, level: 1 }, settings);
      assert((await mine(member)).state === "pending", "Camp", "A rejected member can ask again");

      const both = [first.id, (await requestOf(fresh)).id];
      const [oneReviewer, another] = await Promise.allSettled([
        acceptCampRequests(both, 1, admin),
        acceptCampRequests(both, 1, admin),
      ]);
      const won = [oneReviewer, another].reduce((sum, r) => sum + (r.status === "fulfilled" ? r.value : 0), 0);
      const accepted = await requestOf(member);
      assert(
        won === 2 && accepted.previousSquadId === home.id && accepted.previousLevel === 1,
        "Camp",
        `Two reviewers at once accept each member once, and the old group is remembered (got ${won})`
      );
      const inside = await mine(member);
      assert(
        inside.state === "accepted" &&
          inside.group?.level === 1 &&
          inside.group.chatUrl === settings.chats.level1 &&
          deriveSquadLevel(inside.group.name) === 1,
        "Camp",
        "Accepting moves the member at once and shows the chat of that level only"
      );
      assert(
        (await refused(sendCampRequest(member, { ...details, level: 1 }, settings))) &&
          (await refused(withdrawCampRequest(member))),
        "Camp",
        "An accepted member can neither send nor withdraw a request"
      );

      const theirs = await loadTrainingScope(member, new Date("2000-01-01"));
      assert(
        theirs.parts.some((part) => !part.camp && part.level === 1) && theirs.parts.every((part) => part.level === 1),
        "Season",
        "An accepted member still sees the sheets of the group they came from"
      );

      await reopenCampRequest(first.id);
      assert(
        (await squadOf(member))?.id === home.id && (await mine(member)).state === "pending",
        "Camp",
        "Taking the answer back returns the member to the old group"
      );
      await withdrawCampRequest(member);
      assert((await mine(member)).state === "none", "Camp", "A waiting request can be withdrawn");
    } finally {
      await prisma.squad.deleteMany({
        where: { OR: [{ id: home.id }, { campLevel: { not: null }, id: { notIn: camps.map((c) => c.id) } }] },
      });
    }
  }
}

async function shutdown() {
  try {
    for (const userId of createdUserIds) {
      await prisma.submission.deleteMany({ where: { userId } });
      await prisma.taskProgress.deleteMany({ where: { userId } });
      await prisma.platformHandle.deleteMany({ where: { userId } });
      await prisma.xpTransaction.deleteMany({ where: { userId } });
      await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
    }
    if (createdUserIds.length > 0) {
      console.log(`Cleaned up ${createdUserIds.length} test user(s) and their rows.`);
    }
  } catch (err) {
    console.error("Cleanup failed — test rows may be left behind:", err);
  }
  await prisma.$disconnect();
}

async function runTests() {
  console.log("\n========================================================");
  console.log("  ICPC AAST Platform — Comprehensive Codebase Test Suite ");
  console.log("========================================================\n");

  await runLogicSuites();

  if (process.env.RUN_DB_INTEGRATION === "1") {
    console.log("\n--------------------------------------------------------");
    await runDatabaseSuites();
  } else {
    console.log("\nSuite 3 & 4 skipped — set RUN_DB_INTEGRATION=1 to run the database suites.");
  }

  console.log("\n--------------------------------------------------------");
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;
  console.log(`Total tests: ${results.length} | Passed: ${passedCount} | Failed: ${failedCount}`);
  console.log("--------------------------------------------------------\n");

  if (failedCount > 0) {
    console.error(`❌ Test suite failed with ${failedCount} errors.`);
    process.exitCode = 1;
  } else {
    console.log("✅ All codebase tests passed successfully!");
  }
}

runTests()
  .catch((err) => {
    console.error("Fatal test runner error:", err);
    process.exitCode = 1;
  })
  .finally(shutdown);

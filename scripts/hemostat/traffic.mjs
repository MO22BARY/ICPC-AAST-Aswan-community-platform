// The traffic Hemostat records: every role reads every list, and each thing staff and trainees
// make lives its whole life once. Sent one request at a time, so each query is known to be its own.
//
// Add a call here when you add a route. An older build may answer it 404: that is a difference
// the report shows, not an error.
const [, , base] = process.argv;

const cairo = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" });
const day = (offset) => cairo.format(new Date(Date.now() + offset * 86_400_000));
const today = day(0);
const statuses = {};

function person(username) {
  const jar = new Map();
  async function call(method, path, body, form) {
    const headers = { "accept-encoding": "identity" };
    if (jar.size) headers.cookie = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
    if (body !== undefined) headers["content-type"] = form ? "application/x-www-form-urlencoded" : "application/json";
    const sent = body === undefined || typeof body === "string" ? body : JSON.stringify(body);
    const response = await fetch(base + path, { method, headers, body: sent, redirect: "manual" });
    for (const cookie of response.headers.getSetCookie()) {
      const [name, ...value] = cookie.split(";")[0].split("=");
      jar.set(name, value.join("="));
    }
    statuses[response.status] = (statuses[response.status] ?? 0) + 1;
    const text = await response.text();
    if (response.status >= 500) console.log(`${response.status} ${method} ${path} as ${username}: ${text.slice(0, 120)}`);
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }
  return {
    get: (path) => call("GET", path),
    post: (path, body) => call("POST", path, body),
    put: (path, body) => call("PUT", path, body),
    patch: (path, body) => call("PATCH", path, body),
    del: (path) => call("DELETE", path),
    async login() {
      const { csrfToken } = await call("GET", "/api/auth/csrf");
      const form = new URLSearchParams({ csrfToken, username, password: "test-password-1", json: "true" });
      await call("POST", "/api/auth/callback/credentials", form.toString(), true);
      const session = await call("GET", "/api/auth/session");
      if (!session?.user) throw new Error(`${username} could not sign in.`);
      return this;
    },
  };
}

const guest = person("guest");
const signIn = (key) => person(`hs_${key}`).login();
const admin = await signIn("admin");
const operation = await signIn("operation");
const training = await signIn("training");
const scientific = await signIn("scientific");
const one = await signIn("one");
const two = await signIn("two");
const newcomer = await signIn("newcomer");
const unverified = await signIn("unverified");
const everybody = [guest, admin, operation, training, scientific, one, two, newcomer, unverified];

const READS = [
  "/api/announcements",
  "/api/attention?all=1",
  "/api/puzzle",
  "/api/puzzle/archive",
  "/api/puzzle/schedule",
  "/api/rooms",
  "/api/sheets",
  "/api/materials",
  "/api/materials?mine=1",
  "/api/scoreboard",
  "/api/scoreboard?season=winter",
  "/api/scoreboard?season=previous",
  "/api/settings/season",
  "/api/notifications",
  "/api/submissions",
  "/api/users",
  `/api/attendance?date=${today}`,
  "/api/handles",
  "/api/duels",
  "/api/duels/standings",
  "/api/team-duels",
  "/api/champions",
  "/api/camp",
  "/api/camp/registrations",
  "/api/users/user_one/xp",
  "/api/squads/squad_one/progress",
];
const everybodyReads = async () => {
  for (const who of everybody) for (const path of READS) await who.get(path);
};
await everybodyReads();

// Announcements, Pay attention and rooms
const notice = { title: "Test notice", category: "General", content: "Read me @hs_one" };
for (const who of [guest, one]) await who.post("/api/announcements", notice);
const announcement = (await admin.post("/api/announcements", notice))?.announcement?.id;
await admin.patch("/api/announcements", { ...notice, id: announcement, isPinned: true });
await one.get("/api/notifications");
await one.post("/api/notifications/read", { keys: [`announcement:${announcement}`] });
await one.get("/api/notifications");
const round = { title: "Local round", startsAt: `${day(3)}T18:00:00Z`, url: "https://codeforces.com/contests" };
await one.post("/api/attention", round);
const attention = (await scientific.post("/api/attention", round))?.item?.id;
await scientific.patch(`/api/attention/${attention}`, { ...round, title: "Local round, moved" });
const place = {
  name: "Lab 9",
  roomNumber: "B-9",
  building: "Main",
  days: "Monday",
  hours: "4 PM to 6 PM",
  assignedGroupId: "squad_one",
  assignedGroupName: "Lvl 1 Monday",
  coachName: "Coach X",
  isOnline: true,
  meetingUrl: "https://meet.google.com/abc",
  meetingPlatform: "Meet",
};
await one.post("/api/rooms", place);
const room = (await operation.post("/api/rooms", place))?.room?.id;
await operation.patch(`/api/rooms/${room}`, { ...place, coachName: "Coach Y" });
for (const who of [guest, one, two]) await who.get("/api/rooms");

// The daily puzzle, the materials and the sheets, with the XP they pay
const puzzle = {
  date: today,
  title: "Trace it",
  category: "CODE_TRACING",
  question: "What prints?",
  options: ["1", "2", "3", "4"],
  correctAnswer: "2",
  explanation: "Because two.",
  xpReward: 20,
};
await one.put("/api/puzzle", puzzle);
await training.put("/api/puzzle", puzzle);
await training.put("/api/puzzle", { ...puzzle, date: day(1), title: "Tomorrow" });
await training.get("/api/puzzle/schedule");
const asked = await one.get("/api/puzzle");
const puzzleId = asked?.puzzle?.id ?? asked?.id;
for (const selectedOption of ["1", "2", "2"]) await one.post("/api/puzzle", { puzzleId, selectedOption });
await two.post("/api/puzzle", { puzzleId, selectedOption: "2" });
await training.del(`/api/puzzle?date=${day(1)}`);

const lesson = {
  group: "Intermediate (Level 1)",
  level: 1,
  camp: false,
  week: 41,
  topic: "Prefix sums",
  mcqQuestion: "How long does it take?",
  mcqOptions: ["n", "n2"],
  mcqAnswer: "n",
  xpReward: 15,
};
await one.post("/api/materials", lesson);
const materialId = (await training.post("/api/materials", lesson))?.material?.id;
for (const selectedOption of ["n2", "n", "n"]) await one.post("/api/material", { materialId, selectedOption });
await two.post("/api/material", { materialId, selectedOption: "n" });

const problem = (title) => ({
  title,
  problemUrl: `https://codeforces.com/group/abc/contest/5/problem/${title}`,
  platform: "INTERNAL",
});
const draft = { title: "Test sheet", level: 1, camp: false, tasks: [problem("A"), problem("B")] };
await one.post("/api/sheets", draft);
const sheet = (await scientific.post("/api/sheets", draft))?.sheet?.id;
const tasks = (await one.get("/api/sheets"))?.sheets?.find((row) => row.id === sheet)?.tasks ?? [];
const tick = (who, task, isCompleted) =>
  who.patch(`/api/tasks/${task.id}/progress`, { isCompleted, targetUserId: "user_one" });
for (const task of tasks) {
  await tick(one, task, true);
  for (const done of [true, false, true]) await tick(scientific, task, done);
}
await scientific.get(`/api/sheets/${sheet}/progress`);
await scientific.patch(`/api/sheets/${sheet}`, { title: "Test sheet 2", level: 1, camp: false, addTasks: [], removeTaskIds: [] });

// Attendance, XP by hand, groups and accounts
const attended = (present) => ({
  date: today,
  records: [
    { userId: "user_one", present },
    { userId: "user_two", present: true },
  ],
});
await one.post("/api/attendance", attended(true));
for (const present of [true, true, false]) await operation.post("/api/attendance", attended(present));
await operation.patch("/api/attendance", { date: today, isBootcamp: true });
await one.post("/api/users/user_one/xp", { amount: 100, reason: "me please" });
for (const amount of [25, -25]) await operation.post("/api/users/user_one/xp", { amount, reason: "by hand" });
const squad = (await operation.post("/api/squads", { name: "Lvl 1 Test" }))?.squad?.id;
await operation.post("/api/squads", { name: "Lvl 1 Test" });
await operation.patch("/api/users/user_newcomer", { squadId: squad });
await newcomer.get("/api/sheets");
await operation.patch(`/api/squads/${squad}`, { name: "Lvl 2 Test" });
for (const who of [operation, one]) await who.patch("/api/users/user_newcomer", { role: "ADMIN" });
await operation.del(`/api/squads/${squad}`);
await newcomer.get("/api/sheets");
const account = { name: "Test Account Three", username: "hs_joined", password: "test-password-1" };
await guest.post("/api/auth/register", account);
await guest.post("/api/auth/register", { ...account, username: "HS_JOINED" });
await one.patch("/api/users/me/password", { currentPassword: "wrong-one-1", newPassword: "another-pass-2" });

// The Winter Camp: open, ask, answer, and close again
const settings = {
  open: true,
  closesOn: day(1),
  chats: { level1: "https://chat.whatsapp.com/one", level2: "https://chat.whatsapp.com/two" },
  level2: { fromLevel1: 1, fromLevel2: 50 },
};
await admin.put("/api/settings/season", { winterCampStartDate: day(5) });
await one.put("/api/camp/settings", settings);
await admin.put("/api/camp/settings", settings);
const application = (name, level) => ({
  name: `Test ${name} Member`,
  university: "AASTMT",
  studyYear: "Year 1",
  whatsapp: "01012345678",
  level,
});
for (const who of [guest, one, two, unverified]) await who.get("/api/notifications");
await unverified.post("/api/camp", application("Unverified", 1));
await two.post("/api/camp", application("Two", 2));
for (const [who, name] of [[one, "One"], [two, "Two"], [newcomer, "New"]]) await who.post("/api/camp", application(name, 1));
const requests = (await operation.get("/api/camp/registrations"))?.requests ?? [];
const requestOf = (key) => requests.find((row) => row.username === `hs_${key}`)?.id;
const answer = (body) => operation.patch("/api/camp/registrations", body);
await answer({ action: "accept", ids: [requestOf("one"), requestOf("newcomer")], level: 1 });
await answer({ action: "reject", id: requestOf("two"), reason: "Write your real name." });
for (const who of [one, two, newcomer]) for (const path of ["/api/camp", "/api/notifications", "/api/sheets"]) await who.get(path);
await answer({ action: "reopen", id: requestOf("newcomer") });
await newcomer.del("/api/camp");
await operation.get("/api/camp/registrations");

// Duels, team duels and the Champions League
const match = { durationMinutes: 30, ratingMin: 800, ratingMax: 1300 };
const customProblems = ["1900A", "1900B", "1900C"];
const duel = (await one.post("/api/duels", { mode: "ICPC", problemCount: 3, ...match, customProblems, opponentId: "user_two" }))?.duel?.id;
for (const path of ["/api/duels", "/api/notifications"]) await two.get(path);
for (const who of [newcomer, two]) await who.post(`/api/duels/${duel}/accept`, {});
await one.post(`/api/duels/${duel}/cancel`, {});
const teams = { rules: "ICPC", teams: 2, teamSize: 2, problemCount: 2, ...match, customProblems: ["1901A", "1901B"] };
const teamDuel = (await one.post("/api/team-duels", teams))?.id;
await two.post(`/api/team-duels/${teamDuel}`, { action: "join", team: 1 });
await one.get(`/api/team-duels/${teamDuel}`);
await one.post(`/api/team-duels/${teamDuel}`, { action: "cancel" });
const cup = {
  title: "Test Cup",
  players: 4,
  teamSize: 1,
  matchesEach: 2,
  bracket: 2,
  playoffs: false,
  matchProblems: 2,
  matchMinutes: 30,
  roundDays: 3,
};
await scientific.post("/api/champions", { action: "open", settings: cup });
for (const who of [one, two]) await who.post("/api/champions", { action: "join" });
await one.post("/api/champions", { action: "leave" });

// What a broken or curious client sends: every one of these is refused politely
const JUNK = ["", "{", "null", "[]", "{}", '{"id":{"$ne":1},"keys":[null],"amount":"9e99"}', '{"title":"\\u0000\\u0000","name":"a\\u0000b"}'];
const WRITES = [
  ["POST", "/api/announcements"],
  ["POST", "/api/attention"],
  ["POST", "/api/rooms"],
  ["PUT", "/api/puzzle"],
  ["POST", "/api/puzzle"],
  ["POST", "/api/materials"],
  ["POST", "/api/material"],
  ["POST", "/api/sheets"],
  ["POST", "/api/attendance"],
  ["POST", "/api/squads"],
  ["PATCH", "/api/users"],
  ["POST", "/api/duels"],
  ["POST", "/api/team-duels"],
  ["POST", "/api/champions"],
  ["POST", "/api/notifications/read"],
  ["PATCH", "/api/users/me/profile"],
  ["POST", "/api/camp"],
  ["PATCH", "/api/camp/registrations"],
  ["PUT", "/api/camp/settings"],
  ["POST", "/api/auth/forgot-password"],
];
const METHODS = { POST: "post", PUT: "put", PATCH: "patch" };
for (const [method, path] of WRITES) for (const body of JUNK) await admin[METHODS[method]](path, body);
for (const id of ["nope", "%00", "x".repeat(300)]) {
  for (const path of [`/api/users/${id}/xp`, `/api/sheets/${id}/progress`, `/api/squads/${id}/progress`, `/api/team-duels/${id}`]) {
    await admin.get(path);
  }
  for (const path of [`/api/users/${id}`, `/api/squads/${id}`, `/api/rooms/${id}`, `/api/sheets/${id}`]) await admin.del(path);
}

// Everything once more, now that there is something to see, and then it is all taken away
await everybodyReads();
await admin.del(`/api/announcements?id=${announcement}`);
await scientific.del(`/api/attention/${attention}`);
await operation.del(`/api/rooms/${room}`);
await training.del(`/api/materials?id=${materialId}`);
await scientific.del(`/api/sheets/${sheet}`);
for (const path of ["/api/sheets", "/api/scoreboard", "/api/users/user_one/xp"]) await one.get(path);

const made = { announcement, attention, room, puzzleId, materialId, sheet, squad, duel, teamDuel, request: requestOf("one") };
const missing = Object.keys(made).filter((what) => !made[what]);
console.log("Answers:", statuses);
if (missing.length) {
  console.log(`Not made, so the traffic no longer fits the routes: ${missing.join(", ")}`);
  process.exitCode = 1;
}

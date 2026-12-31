// summary.mjs REPORT: what the new build answers differently, in the words of the job summary.
//
// A change is something to read, not a failure: most pull requests are meant to change something.
// It fails when a request that worked is now a server error, or when nobody could sign in, since
// then nothing behind the sign-in was compared.
import { appendFileSync, readFileSync } from "node:fs";

const MAX_LINES = 150;
const SIGN_IN = "POST /api/auth/callback/credentials";

// New on every run whatever the code does. Compared by value and not by field name, so an id or
// a time that turns into something else still counts as a change.
const RANDOM = [
  [/\bcm[a-z0-9]{23}\b/g, "<id>"],
  [/\b\d{4}-\d\d-\d\dT[\d:.]+Z/g, "<time>"],
  [/\b1[789]\d{11}\b/g, "<time>"],
  [/\b[0-9a-f]{64}\b/g, "<token>"],
];
const steady = (value) => RANDOM.reduce((text, [pattern, name]) => text.replace(pattern, name), String(value ?? ""));
const short = (text) => (text.length > 160 ? `${text.slice(0, 160)}...` : text);

const lines = readFileSync(process.argv[2], "utf8").trim().split("\n").map((line) => JSON.parse(line));
const total = lines.find((line) => line.summary)?.summary;
const requests = lines.find((line) => line.run)?.run.requests;
if (!total || !requests) throw new Error("The report is not complete, so nothing was compared.");

const changes = new Map();
const broken = [];
for (const { diff } of lines) {
  const finding = diff?.finding;
  if (!finding) continue;
  const { kind, seq, endpoint, path, before, after, ...more } = finding;
  const [was, is] = [steady(before), steady(after)];
  if (was === is && before !== undefined && Object.keys(more).length === 0) continue;

  const failsNow =
    kind === "no_response" ||
    (kind === "status" && Number(after) >= 500) ||
    (kind === "status" && endpoint === SIGN_IN && Number(after) >= 400);
  if (failsNow && Number(before) < 500) {
    broken.push(`${endpoint}: ${before} -> ${after || "no answer"} (request ${seq})`);
  }
  const extra = Object.keys(more).length ? ` ${steady(JSON.stringify(more))}` : "";
  // "[3]" and "[4]" of one list are one change.
  const where = [kind, path?.replace(/\[\d+\]/g, "[]")].filter(Boolean).join(" ");
  const text = `${where}: ${short(was) || "nothing"} -> ${short(is) || "nothing"}${extra}`;
  const name = steady(endpoint).replace(/x{50,}/, "xxx");
  const known = changes.get(name) ?? new Map();
  known.set(text, (known.get(text) ?? 0) + 1);
  changes.set(name, known);
}

const details = [...changes].flatMap(([endpoint, known]) => [
  "",
  endpoint,
  ...[...known].map(([text, times]) => `  ${text}${times > 1 ? `  (${times} times)` : ""}`),
]);
if (details.length > MAX_LINES) details.splice(MAX_LINES, Infinity, "", "The rest is in the report file of this run.");

const summary = [
  `### ${broken.length ? "Hemostat: something broke" : changes.size ? "Hemostat: some answers changed" : "Hemostat: no differences"}`,
  "",
  `${requests} requests recorded on the base branch and sent again to this build. ` +
    `${changes.size} endpoints answer differently. Database statements: ${total.sql_before} before, ${total.sql_after} now.`,
  // Indented and not fenced: an answer cannot close an indented block.
  ...(broken.length ? ["", "Worked before, fails now:", "", ...broken.map((line) => `    ${line}`)] : []),
  ...(details.length ? ["", ...details.map((line) => `    ${line}`)] : []),
  "",
].join("\n");

console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
if (broken.length) {
  console.log(`::error::${broken.length} requests that worked on the base branch fail on this build`);
  process.exitCode = 1;
}

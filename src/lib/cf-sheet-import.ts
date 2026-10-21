// src/lib/cf-sheet-import.ts
// Server-only importer for Codeforces GROUP contest sheets
// (https://codeforces.com/group/<groupHandle>/contest/<contestId>).
//
// The public Codeforces API cannot see group contests at all — contest.standings
// returns "Contest not found" and user.status never reports group submissions —
// so the problem list is scraped from the group's /problems page. With a group
// member's session cookie (CODEFORCES_SESSION_COOKIE) even PRIVATE contests are
// readable; otherwise they stay login-gated and the admin gets a clear error.
//
// NOTE: Codeforces HTML pages sit behind a Cloudflare TLS-fingerprint challenge
// that Node global fetch fails ("Just a moment…", HTTP 403) while curl passes.
// We try fetch first and fall back to curl. The problem-list scraping is best
// effort: if both fail the admin gets a clear error, never fake data.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
export interface GroupSheetProblem {
  index: string;
  title: string;
  url: string;
}

const GROUP_CONTEST_RE =
  /^https?:\/\/(?:www\.)?codeforces\.com\/group\/([A-Za-z0-9_-]+)\/contest\/(\d+)\/?/i;

export function parseGroupContestUrl(url: string): { groupHandle: string; contestId: number } | null {
  const m = url.trim().match(GROUP_CONTEST_RE);
  if (!m) return null;
  return { groupHandle: m[1], contestId: Number(m[2]) };
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) =>
      String.fromCodePoint(parseInt(code, hex ? 16 : 10))
    )
    .replace(/\s+/g, " ")
    .trim();
}

const BROWSER_UA =
  "Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0";

/**
 * Optional Codeforces session cookie (the group owner's own browser session,
 * e.g. `JSESSIONID=...; XSRF-TOKEN=...`) stored ONLY in the server env. It
 * lets the server read private group contests — problems and submissions —
 * exactly as the owner sees them. Never sent to any client.
 */
export function cfSessionCookie(): string | null {
  const value = process.env.CODEFORCES_SESSION_COOKIE?.trim();
  return value ? value : null;
}

// Legit problem pages reference challenges.cloudflare.com too — only the
// interstitial's <title> is a reliable block marker.
function isCfChallenge(html: string): boolean {
  return /<title>\s*Just a moment/i.test(html);
}

const PRIVATE_CONTEST_MSG =
  "This Codeforces contest is members-only (it asks to log in). Save a valid CODEFORCES_SESSION_COOKIE on the server (a group member's session), or add the problems manually.";

/** Fetch a Codeforces HTML page: Node fetch first, curl fallback for the Cloudflare fingerprint check. Detects login-gated (private) pages. */
export async function fetchCfHtml(url: string): Promise<string> {
  const cookie = cfSessionCookie();
  try {
    const res = await fetch(url, {
      cache: "no-store",
      redirect: "manual",
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept-Language": "en-US,en;q=0.9",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status >= 300 && res.status < 400 && (res.headers.get("location") || "").includes("/enter")) {
      throw new Error(PRIVATE_CONTEST_MSG);
    }
    if (res.ok) {
      const html = await res.text();
      if (!isCfChallenge(html)) return html;
    }
  } catch (err) {
    if (err instanceof Error && err.message === PRIVATE_CONTEST_MSG) throw err;
    // fall through to curl
  }

  try {
    const { stdout } = await execFileAsync(
      "curl",
      [
        "-s",
        "-D",
        "-",
        "--max-time",
        "20",
        "-A",
        BROWSER_UA,
        "-H",
        "Accept-Language: en-US,en;q=0.9",
        ...(cookie ? ["-H", `Cookie: ${cookie}`] : []),
        url,
      ],
      { maxBuffer: 30 * 1024 * 1024, timeout: 25_000 }
    );
    const sep = stdout.includes("\r\n\r\n") ? "\r\n\r\n" : "\n\n";
    const split = stdout.indexOf(sep);
    const headers = split >= 0 ? stdout.slice(0, split) : "";
    const body = split >= 0 ? stdout.slice(split + sep.length) : stdout;

    if (/location:.*\/enter/i.test(headers)) throw new Error(PRIVATE_CONTEST_MSG);
    if (!/HTTP\/[\d.]+ 200/.test(headers) || isCfChallenge(body)) {
      throw new Error(
        "Could not read the Codeforces page (Cloudflare blocked the server or the link is invalid)."
      );
    }
    return body;
  } catch (err) {
    if (err instanceof Error && (err.message === PRIVATE_CONTEST_MSG || err.message.includes("Cloudflare blocked"))) {
      throw err;
    }
    throw new Error(
      "Could not read the Codeforces page (Cloudflare blocked the server or the link is invalid)."
    );
  }
}

/**
 * Fetches the group contest's /problems page and extracts every problem
 * statement block: the visible title ("A. Summation") plus a canonical
 * per-problem URL the trainees click.
 */
export async function fetchGroupSheetProblems(
  groupHandle: string,
  contestId: number
): Promise<GroupSheetProblem[]> {
  const base = `https://codeforces.com/group/${groupHandle}/contest/${contestId}`;
  const html = await fetchCfHtml(`${base}/problems`);

  const blocks = html.split('<div class="problem-statement">').slice(1);
  const problems: GroupSheetProblem[] = [];
  for (const block of blocks) {
    const titleMatch = block.match(/class="title">([\s\S]*?)<\/(?:span|div|h2)>/);
    if (!titleMatch) continue;
    const title = decodeEntities(titleMatch[1].replace(/<[^>]+>/g, ""));
    const idxMatch = title.match(/^([A-Za-z0-9]+)\.?\s+(.*)$/);
    if (!idxMatch) continue;
    problems.push({
      index: idxMatch[1].toUpperCase(),
      title: `${idxMatch[1].toUpperCase()}. ${idxMatch[2]}`,
      url: `${base}/problem/${idxMatch[1].toUpperCase()}`,
    });
  }
  return problems;
}

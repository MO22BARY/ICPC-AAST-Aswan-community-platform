// src/lib/cf-group-sync.ts
// Auto-detects solves made inside Codeforces GROUP contests (including private
// ones, via CODEFORCES_SESSION_COOKIE) by scraping the contest standings table.
//
// Why standings: the public CF API never reports group submissions
// (user.status omits them, contest.standings says "Contest not found"), so
// standings HTML is the only source that says "handle X accepted problem A".
// Team rows credit every member handle. Results are cached briefly per contest
// so a cron pass over many users fetches each sheet's standings once.
import { fetchCfHtml } from "@/lib/cf-sheet-import";

const MAX_PAGES = 10; // 50 rows/page — covers any realistic community group
const CACHE_MS = 5 * 60 * 1000;

const solveCache = new Map<string, { at: number; byHandle: Map<string, Set<string>> }>();

/** Parse one standings table into handle(lowercased) → solved problem indexes. */
function parseStandingsTable(
  tableHtml: string,
  byHandle: Map<string, Set<string>>
): { rows: number; firstId: string | null } {
  const headerEnd = tableHtml.indexOf('participantId=');
  const header = headerEnd >= 0 ? tableHtml.slice(0, headerEnd) : tableHtml;
  const indexes = [...header.matchAll(/href="[^"]*\/problem\/([A-Za-z0-9]+)"/g)].map((m) =>
    m[1].toUpperCase()
  );
  if (indexes.length === 0) return { rows: 0, firstId: null };

  const rows = tableHtml.split(/<tr[^>]*participantId=/).slice(1);
  let firstId: string | null = null;
  for (const row of rows) {
    if (firstId === null) firstId = row.match(/^\s*"(\d+)"/)?.[1] ?? row.slice(0, 20);
    const handles = [...row.matchAll(/href="\/profile\/([A-Za-z0-9_.\-\[\]]+)"/g)].map((m) => m[1]);
    if (handles.length === 0) continue;
    // Problem cells are exactly the <td>s carrying a contestId attribute, in
    // column order — rank/score cells never have one.
    const cells = [...row.matchAll(/<td\s+contestId="(\d+)"([^>]*)>([\s\S]*?)<\/td>/g)];
    cells.slice(0, indexes.length).forEach((cell, col) => {
      const accepted = /acceptedSubmissionId=/.test(cell[2]) || /cell-accepted/.test(cell[3]);
      if (!accepted) return;
      for (const handle of handles) {
        const key = handle.toLowerCase();
        const solved = byHandle.get(key) ?? new Set<string>();
        solved.add(indexes[col]);
        byHandle.set(key, solved);
      }
    });
  }
  return { rows: rows.length, firstId };
}

/**
 * Fetches every standings page of a group contest and returns
 * handle(lowercased) → set of accepted problem indexes ("A", "B2", …).
 */
export async function fetchGroupContestSolves(
  groupHandle: string,
  contestId: number
): Promise<Map<string, Set<string>>> {
  const cacheKey = `${groupHandle}/${contestId}`;
  const hit = solveCache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.byHandle;

  const base = `https://codeforces.com/group/${groupHandle}/contest/${contestId}/standings`;
  const byHandle = new Map<string, Set<string>>();
  let previousFirstId: string | null = null;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = page === 1 ? base : `${base}/page/${page}`;
    let html: string;
    try {
      html = await fetchCfHtml(url);
    } catch (err) {
      // Past the first page a 404 simply means "no more pages" — the crawl
      // stops with everything collected so far. Only page 1 failing is fatal.
      if (page > 1) break;
      throw err;
    }
    const start = html.indexOf('<table class="standings">');
    if (start < 0) break;
    const table = html.slice(start, html.indexOf("</table>", start));
    const { rows, firstId } = parseStandingsTable(table, byHandle);
    // Stop on the last page, or when CF echoes the same page again.
    if (rows === 0 || firstId === previousFirstId) break;
    previousFirstId = firstId;
  }

  solveCache.set(cacheKey, { at: Date.now(), byHandle });
  return byHandle;
}

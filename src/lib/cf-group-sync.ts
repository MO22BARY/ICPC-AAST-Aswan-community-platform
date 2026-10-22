// src/lib/cf-group-sync.ts
// Auto-detects solves made inside Codeforces GROUP contests — private ones
// included — with the signed official API: a `contest.status` request carrying
// apiKey/time/apiSig returns the whole submission list of a group contest when
// the key belongs to one of its members. No scraping, no session cookies.
//
// Team parties are credited to every member handle, exactly as the standings
// table shows them. Results are cached briefly per contest so one cron pass over
// many trainees fetches each sheet once.
import { fetchContestStatus, submissionHandles } from "@/lib/codeforces";

const CACHE_MS = 5 * 60 * 1000;

export interface GroupContestSolves {
  /** handle(lowercased) → accepted problem indexes ("A", "B2", …). */
  solves: Map<string, Set<string>>;
  /** Non-null when Codeforces has more submissions than we paged through. */
  truncatedAfter: number | null;
}

const solveCache = new Map<number, { at: number; solves: GroupContestSolves }>();

/**
 * Accepted solves per handle for one group contest. The result is cached so a
 * whole cron pass reads each contest once — which is why the run warms these
 * caches up front instead of letting the first trainee pay for the paging.
 */
export async function fetchGroupContestSolves(contestId: number): Promise<GroupContestSolves> {
  const cached = solveCache.get(contestId);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.solves;

  const { submissions, truncatedAfter } = await fetchContestStatus(contestId);
  const solves = new Map<string, Set<string>>();

  for (const submission of submissions) {
    if (submission.verdict !== "OK") continue;
    const index = submission.problem?.index?.toUpperCase();
    if (!index) continue;
    for (const handle of submissionHandles(submission)) {
      const key = handle.toLowerCase();
      const solved = solves.get(key) ?? new Set<string>();
      solved.add(index);
      solves.set(key, solved);
    }
  }

  const entry = { solves, truncatedAfter };
  solveCache.set(contestId, { at: Date.now(), solves: entry });
  return entry;
}

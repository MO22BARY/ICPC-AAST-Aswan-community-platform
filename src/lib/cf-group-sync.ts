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

const solveCache = new Map<number, { at: number; byHandle: Map<string, Set<string>> }>();

/**
 * Returns handle(lowercased) → set of accepted problem indexes ("A", "B2", …)
 * for one group contest.
 */
export async function fetchGroupContestSolves(
  contestId: number
): Promise<Map<string, Set<string>>> {
  const cached = solveCache.get(contestId);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.byHandle;

  const submissions = await fetchContestStatus(contestId);
  const byHandle = new Map<string, Set<string>>();

  for (const submission of submissions) {
    if (submission.verdict !== "OK") continue;
    const index = submission.problem?.index?.toUpperCase();
    if (!index) continue;
    for (const handle of submissionHandles(submission)) {
      const key = handle.toLowerCase();
      const solved = byHandle.get(key) ?? new Set<string>();
      solved.add(index);
      byHandle.set(key, solved);
    }
  }

  solveCache.set(contestId, { at: Date.now(), byHandle });
  return byHandle;
}

// src/lib/cf-sheet-import.ts
// Reads the problem list of a Codeforces GROUP contest sheet
// (https://codeforces.com/group/<groupHandle>/contest/<contestId>) through the
// signed official API, so even a PRIVATE group needs neither scraping nor a
// session cookie — the API key of a group member is enough.
import { fetchContestProblems, fetchContestStatus } from "@/lib/codeforces";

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

/**
 * `contest.standings` carries the authoritative problem list. Codeforces can
 * refuse it while a contest is still running, so fall back to the problems that
 * already have submissions — that never invents a problem, it can only miss an
 * untouched one.
 */
export async function fetchGroupSheetProblems(
  groupHandle: string,
  contestId: number
): Promise<GroupSheetProblem[]> {
  const base = `https://codeforces.com/group/${groupHandle}/contest/${contestId}`;

  let problems: { index?: string; name?: string }[];
  try {
    problems = await fetchContestProblems(contestId);
  } catch {
    const seen = new Map<string, string>();
    const { submissions } = await fetchContestStatus(contestId);
    for (const submission of submissions) {
      const index = submission.problem?.index?.toUpperCase();
      if (index && !seen.has(index)) seen.set(index, submission.problem.name);
    }
    problems = [...seen].map(([index, name]) => ({ index, name }));
  }

  return problems
    .filter((problem): problem is { index: string; name: string } =>
      Boolean(problem.index && problem.name)
    )
    .map((problem) => ({
      index: problem.index.toUpperCase(),
      title: `${problem.index.toUpperCase()}. ${problem.name}`,
      url: `${base}/problem/${problem.index.toUpperCase()}`,
    }))
    .sort((a, b) => a.index.localeCompare(b.index, undefined, { numeric: true }));
}

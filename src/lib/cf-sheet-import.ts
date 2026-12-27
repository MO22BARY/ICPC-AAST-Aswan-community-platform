// src/lib/cf-sheet-import.ts
// Reads the problem list of the Codeforces contest a sheet links to through the signed
// official API, so even a PRIVATE group needs neither scraping nor a session cookie — the
// API key of a group member is enough.
import { fetchContestProblems, fetchContestStatus } from "@/lib/codeforces";
import { type ContestLink } from "@/lib/sheet-link";

export interface SheetProblem {
  index: string;
  title: string;
  url: string;
  rating: number | null;
}

/**
 * `contest.standings` carries the authoritative problem list. Codeforces can
 * refuse it while a contest is still running, so fall back to the problems that
 * already have submissions — that never invents a problem, it can only miss an
 * untouched one.
 */
export async function fetchSheetProblems({ contestId, page }: ContestLink): Promise<SheetProblem[]> {
  let problems: { index?: string; name?: string; rating?: number }[];
  try {
    problems = await fetchContestProblems(contestId);
  } catch {
    const seen = new Map<string, { index: string; name: string; rating?: number }>();
    const { submissions } = await fetchContestStatus(contestId);
    for (const { problem } of submissions) {
      const index = problem?.index?.toUpperCase();
      if (index && !seen.has(index)) seen.set(index, { index, name: problem.name, rating: problem.rating });
    }
    problems = [...seen.values()];
  }

  return problems
    .filter((problem): problem is { index: string; name: string; rating?: number } =>
      Boolean(problem.index && problem.name)
    )
    .map(({ index, name, rating }) => ({
      index: index.toUpperCase(),
      title: `${index.toUpperCase()}. ${name}`,
      url: `${page}/problem/${index.toUpperCase()}`,
      rating: rating ?? null,
    }))
    .sort((a, b) => a.index.localeCompare(b.index, undefined, { numeric: true }));
}

import * as z from "zod";
import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { isHttpUrl } from "@/lib/safe-url";
import { isAuthorableLevel } from "@/lib/squad-level";

const problems = z
  .array(
    z.object({
      title: z.string().trim().min(1),
      problemUrl: z.string().url().refine(isHttpUrl, "Problem URL must be an http(s) link."),
      platform: z.enum(["CODEFORCES", "VJUDGE", "INTERNAL"]),
      rating: z.number().int().optional(),
    })
  )
  .default([]);

const about = {
  title: z.string().trim().min(2).max(120),
  description: z.string().max(500).optional(),
  level: z.number().refine(isAuthorableLevel, "Level must be 1 or 2"),
  /** One of the camp's sheets, or from before it. */
  camp: z.boolean(),
};

export const createSheetSchema = z.object({ ...about, tasks: problems });

export const updateSheetSchema = z.object({
  ...about,
  addTasks: problems,
  removeTaskIds: z.array(z.string().min(1)).max(200).default([]),
});

/** What is wrong with a problem that says it is on Codeforces, or null when nothing is. */
export function badProblemLink(tasks: z.infer<typeof problems>): string | null {
  const bad = tasks.find((t) => t.platform === "CODEFORCES" && !buildProblemIdFromUrl(t.problemUrl));
  return bad
    ? `Task "${bad.title}" has an invalid Codeforces URL: "${bad.problemUrl}". Please use a valid Codeforces problem URL (e.g. https://codeforces.com/problemset/problem/4/A).`
    : null;
}

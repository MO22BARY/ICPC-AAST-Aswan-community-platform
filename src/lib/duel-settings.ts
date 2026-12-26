// src/lib/duel-settings.ts
// The choices a duel starts from, the same for two players and for teams.
import { z } from "zod";
import {
  CF_TAGS,
  DUEL_MINUTES,
  everySolveCounts,
  FIRST_YEAR,
  MAX_PROBLEMS,
  parseProblemId,
  type DuelRulesKey,
} from "@/lib/duel-rules";

const rating = z.number().int().min(800).max(3500);
const tags = z.array(z.enum(CF_TAGS)).max(CF_TAGS.length).default([]);
const year = z
  .number()
  .int()
  .min(FIRST_YEAR)
  .refine((y) => y <= new Date().getUTCFullYear(), "That year has not begun.");

export const problemChoiceFields = {
  problemCount: z.number().int().min(1).max(MAX_PROBLEMS),
  ratingMin: rating,
  ratingMax: rating,
  tags,
  avoidTags: tags,
  sinceYear: year.nullish(),
  /** The host's own list, such as "1900A". It replaces everything above. */
  customProblems: z
    .array(z.string().refine((id) => parseProblemId(id) !== null, "Write problems like 1900A."))
    .max(MAX_PROBLEMS)
    .default([]),
};

export const duelSettingsFields = {
  ...problemChoiceFields,
  durationMinutes: z.number().int().min(DUEL_MINUTES.min).max(DUEL_MINUTES.max),
  minutesPerProblem: z.number().int().min(1).max(60).nullish(),
  freezeMinutes: z.number().int().min(0).max(DUEL_MINUTES.max).default(0),
};

export interface ProblemChoice {
  problemCount: number;
  ratingMin: number;
  ratingMax: number;
  tags: string[];
  avoidTags: string[];
  sinceYear: number | null;
  customProblems: string[];
}

export interface DuelSettings extends ProblemChoice {
  durationMinutes: number;
  minutesPerProblem: number | null;
  freezeMinutes: number;
}

const loose = z.object(duelSettingsFields);

/** Drops what the chosen rules do not use. Returns the reason when the settings contradict themselves. */
export function settleDuelSettings(rules: DuelRulesKey, raw: z.infer<typeof loose>): DuelSettings | string {
  if (raw.ratingMin > raw.ratingMax) return "The highest rating is below the lowest one.";
  const customProblems = [...new Set(raw.customProblems.map((id) => parseProblemId(id) as string))];
  const problemCount = customProblems.length || raw.problemCount;
  const minutesPerProblem =
    rules === "SPRINT" ? (raw.minutesPerProblem ?? Math.max(1, Math.round(raw.durationMinutes / problemCount))) : null;
  const durationMinutes = minutesPerProblem ? problemCount * minutesPerProblem : raw.durationMinutes;
  if (durationMinutes > DUEL_MINUTES.max) return `A duel lasts ${DUEL_MINUTES.max} minutes at most.`;
  const freezeMinutes = everySolveCounts(rules) ? raw.freezeMinutes : 0;
  if (freezeMinutes >= durationMinutes) return "The freeze has to be shorter than the duel.";
  const avoidTags = [...new Set(raw.avoidTags)];
  return {
    ratingMin: raw.ratingMin,
    ratingMax: raw.ratingMax,
    tags: [...new Set(raw.tags)].filter((t) => !avoidTags.includes(t)),
    avoidTags,
    sinceYear: raw.sinceYear ?? null,
    customProblems,
    problemCount,
    minutesPerProblem,
    durationMinutes,
    freezeMinutes,
  };
}

// src/lib/squad-level.ts
// Derives a training level (1 or 2) from a squad NAME.
//
// Provisional by necessity: `Squad` has no level column, so every level shown in
// the UI is inferred from free text. This is the single copy of that rule — the
// four divergent versions it replaces disagreed with each other (e.g. "L1 sat"
// matched `includes("1")` in one place and matched nothing in another).
// Revisit when a real `Squad.level` column exists.

export const LEVEL_1 = 1; // Intermediate
export const LEVEL_2 = 2; // Advanced

export type SquadLevel = typeof LEVEL_1 | typeof LEVEL_2;

const LEVEL_LABELS: Record<SquadLevel, string> = {
  [LEVEL_1]: "Level 1",
  [LEVEL_2]: "Level 2",
};

/** Levels usable when AUTHORING content — the community runs exactly these two. */
export const AUTHORABLE_LEVELS = [LEVEL_1, LEVEL_2] as const;
export type AuthorableLevel = (typeof AUTHORABLE_LEVELS)[number];

/** Server-side guard for create/update payloads; keeps zod out of this module. */
export function isAuthorableLevel(level: number): level is AuthorableLevel {
  return (AUTHORABLE_LEVELS as readonly number[]).includes(level);
}

/**
 * Most-specific marker wins: 2 is checked before 1 so "L2" is never read as the
 * "L1"-family. Returns null when the name carries no level marker at all —
 * callers must not render an inferred level they do not have.
 */
export function deriveSquadLevel(squadName?: string | null): SquadLevel | null {
  if (!squadName) return null;
  const name = squadName.toLowerCase();

  if (/\blevel\s*2\b|\bl2\b|advanced/.test(name)) return LEVEL_2;
  if (/\blevel\s*1\b|\bl1\b|intermediate/.test(name)) return LEVEL_1;

  return null;
}

export function levelBadgeLabel(level: SquadLevel | null): string {
  return level === null ? "Cohort" : LEVEL_LABELS[level];
}

/**
 * The cohort name stored on `Material.group` / `CommunitySession` rows. Kept as
 * data rather than derived, so these strings must stay byte-identical to the rows
 * already in the database.
 */
const LEVEL_GROUP_LABELS: Record<AuthorableLevel, string> = {
  [LEVEL_1]: "Intermediate (Level 1)",
  [LEVEL_2]: "Advanced (Level 2)",
};

export function levelGroupLabel(level: AuthorableLevel): string {
  return LEVEL_GROUP_LABELS[level];
}

/** Cohort sort order for level-grouped lists; unknown levels sort last. */
export function levelSortValue(level: SquadLevel | null): number {
  return level === null ? Number.POSITIVE_INFINITY : level;
}

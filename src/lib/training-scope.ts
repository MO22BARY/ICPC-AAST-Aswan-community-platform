// src/lib/training-scope.ts
// Which sheets and materials are a member's own: the one answer the pages, the bell, the solve
// sync and the check-in all ask for.
//
// The camp's sheets belong to its two groups and open on its first day, so staff can prepare them
// before it. What came before the camp stays open at the level the member trained at.
import { prisma } from "@/lib/prisma";
import { getWinterCampCutoffUtc, getWinterCampStartDate } from "@/lib/season";
import { deriveSquadLevel } from "@/lib/squad-level";

/** Sheets and materials carry the same two columns, so one of these picks either of them. */
export interface ScopePart {
  camp: boolean;
  level: number;
}

export interface MemberTraining {
  squad: { name: string; campLevel: number | null } | null;
  /** The level they had before the camp moved them; null when they had none. */
  previousLevel?: number | null;
}

/** Nothing for a member with no group, or one whose name says no level. */
export function scopeOf({ squad, previousLevel }: MemberTraining, campStarted: boolean): ScopePart[] {
  const level = squad?.campLevel ?? deriveSquadLevel(squad?.name);
  if (level === null) return [];
  if (squad?.campLevel == null) return [{ camp: false, level }];
  return [...(campStarted ? [{ camp: true, level }] : []), { camp: false, level: previousLevel ?? level }];
}

/** The instant the camp's own sheets open. null when no start day is set: they are open then. */
export const campOpensAt = async (): Promise<Date | null> => getWinterCampCutoffUtc(await getWinterCampStartDate());

export interface TrainingScope {
  /** Empty when nothing is theirs; as a filter, `{ OR: [] }` then matches no row. */
  parts: ScopePart[];
  campStarted: boolean;
  campOpensAt: Date | null;
}

export async function loadTrainingScope(userId: string, now = new Date()): Promise<TrainingScope> {
  const [user, opensAt] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        squad: { select: { name: true, campLevel: true } },
        campRegistration: { select: { previousLevel: true } },
      },
    }),
    campOpensAt(),
  ]);
  const campStarted = opensAt === null || now >= opensAt;
  return {
    parts: scopeOf({ squad: user?.squad ?? null, previousLevel: user?.campRegistration?.previousLevel }, campStarted),
    campStarted,
    campOpensAt: opensAt,
  };
}

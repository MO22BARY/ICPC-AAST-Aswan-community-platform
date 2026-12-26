// src/types/sheets.ts
export interface SheetTask {
  id: string;
  title: string;
  problemUrl: string;
  platform: string;
  rating?: number | null;
}

/** A sheet of the trainee's own level, as /api/sheets sends it. */
export interface WorkspaceSheet {
  id: string;
  title: string;
  level?: number | null;
  /** Direct link to the whole sheet on Codeforces (from the stored description). */
  sheetUrl?: string | null;
  /** XP this sheet has actually paid out, summed from the ledger. */
  xpEarned: number;
  /** A Codeforces task is done by a synced solve and never by a click; the others by a coach's tick. */
  tasks: (SheetTask & { isCompleted: boolean })[];
}

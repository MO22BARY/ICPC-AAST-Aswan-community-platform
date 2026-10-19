// src/types/solves.ts
export interface RecentSolveItem {
  id: string;
  problemId?: string;
  problemName?: string;
  problemUrl?: string | null;
  problemRating?: number | null;
  solvedAt: string | Date;
}

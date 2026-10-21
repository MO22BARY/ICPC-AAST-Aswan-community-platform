// src/types/solves.ts
export interface RecentSolveItem {
  id: string;
  problemId?: string;
  problemName?: string;
  problemUrl?: string | null;
  problemRating?: number | null;
  solvedAt: string | Date;
  /** "synced" came from the Codeforces API; "ticked" was marked by a coach. */
  source?: "synced" | "ticked";
}

/** A solve credited to a trainee's curriculum, from either recording path. */
export interface TraineeSolve {
  id: string;
  problemId: string;
  problemName: string;
  problemUrl: string | null;
  problemRating: number | null;
  solvedAt: Date;
  source: "synced" | "ticked";
}

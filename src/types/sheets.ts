// src/types/sheets.ts
export interface SheetTask {
  id: string;
  title: string;
  problemUrl: string;
  platform: string;
  rating?: number | null;
}

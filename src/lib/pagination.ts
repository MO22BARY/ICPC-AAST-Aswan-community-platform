// src/lib/pagination.ts
// The page list Codeforces draws under its standings: the first page, the last
// page, the current one and its two neighbours, with a gap wherever that skips.

export type PageEntry = number | "gap";

export function pageEntries(current: number, pageCount: number): PageEntry[] {
  const wanted = [1, pageCount, current - 1, current, current + 1]
    .filter((page) => page >= 1 && page <= pageCount)
    .sort((a, b) => a - b);

  const entries: PageEntry[] = [];
  let previous = 0;
  for (const page of wanted) {
    if (entries.length && page - previous > 1) entries.push("gap");
    if (previous !== page) entries.push(page);
    previous = page;
  }
  return entries;
}

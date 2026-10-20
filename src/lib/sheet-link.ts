// src/lib/sheet-link.ts
// The Sheet model has no sheetUrl column: the admin pastes the Codeforces link
// and it is stored inside `description` as "Codeforces Sheet: <url>".
// Shared by the trainee API (to expose the link) and both admin/trainee UIs.
export function codeforcesUrlFromDescription(description?: string | null): string | null {
  if (!description) return null;
  const match = description.match(/https?:\/\/(www\.)?codeforces\.com\/[^\s\]\)\>]+/i);
  return match ? match[0] : null;
}

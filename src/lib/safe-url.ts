// src/lib/safe-url.ts
// Every stored link is rendered as an anchor href by React, and React 18 only
// warns about javascript:/data: URLs — it still writes them into the DOM. So a
// link is only accepted when it parses as an http(s) URL.

export function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * The page of this site that `value` asks for, or null when it leads anywhere else. Browsers
 * drop tabs and line breaks from an address, so "/<tab>/evil.com" is another site: the parser
 * decides, not the first characters.
 */
export function sameSitePath(value: string | null, origin: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, origin);
    // The parser may leave "//evil.com" as a path of ours, which is an address once it stands alone.
    if (url.origin !== origin || url.pathname.startsWith("//")) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

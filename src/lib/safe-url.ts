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

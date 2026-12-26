// src/lib/standings-cache.ts
// The boards everybody opens are worked out once and kept, instead of once per visitor.
// Whatever changes XP, names, groups or duel results calls `refreshStandings`.
import { revalidateTag, unstable_cache } from "next/cache";

const TAG = "standings";
/** Catches what nobody announced. */
const KEEP_SECONDS = 5 * 60;

/** `name` also names the shape of the answer: change it when the answer changes. */
export const keepStandings = <Args extends (string | number | null)[], T>(name: string, read: (...args: Args) => Promise<T>) =>
  unstable_cache(read, [name], { tags: [TAG], revalidate: KEEP_SECONDS });

export const refreshStandings = () => revalidateTag(TAG);

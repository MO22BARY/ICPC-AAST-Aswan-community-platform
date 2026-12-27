// src/lib/mentions.ts
// One definition of what an @mention looks like, shared by the composer's
// autocomplete, the server's account lookup and the feed's renderer, so the three
// cannot disagree about where a username starts and stops.

/** What registration allows in a username, so the dot after "@omar." ends the sentence, not the name. */
const NAME = "[a-zA-Z0-9_]";

/** Splitting with this capture group yields the @tokens as their own parts. */
export const MENTION_SPLIT = new RegExp(`(@${NAME}{2,})`, "g");

/** The usernames a finished message mentions, without their "@". */
export function mentionedNames(text: string): string[] {
  return [...text.matchAll(new RegExp(`@(${NAME}{2,})`, "g"))].map((match) => match[1]);
}

/**
 * The @token the caret currently sits in, or null when it isn't in one. The query
 * may be empty — "@" alone opens the list — so it is not held to the 2-character
 * minimum a completed mention needs. `from` is the index of the "@" itself.
 */
export function activeMention(
  textBeforeCaret: string
): { query: string; from: number } | null {
  const match = new RegExp(`(?:^|\\s)@(${NAME}*)$`).exec(textBeforeCaret);
  if (!match) return null;
  const query = match[1];
  return { query, from: textBeforeCaret.length - query.length - 1 };
}

/**
 * Finish the @token the caret sits in with `username` and say where the caret
 * belongs afterwards — past the separating space, so the next word he types never
 * glues onto the name. Returns null when the caret is not in a token, which leaves
 * the message untouched instead of splicing at a stale offset.
 */
export function applyMention(
  content: string,
  caret: number,
  username: string
): { value: string; caret: number } | null {
  const active = activeMention(content.slice(0, caret));
  if (!active) return null;
  const tail = content.slice(caret);
  // One space between the name and whatever follows, never two.
  const rest = /^\s/.test(tail) ? tail : ` ${tail}`;
  return {
    value: `${content.slice(0, active.from)}@${username}${rest}`,
    caret: active.from + username.length + 1 + (rest.length - rest.trimStart().length),
  };
}

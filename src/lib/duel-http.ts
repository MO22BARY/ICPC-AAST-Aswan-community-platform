// src/lib/duel-http.ts
import { NextResponse } from "next/server";
import { DuelError } from "@/lib/duel-problems";
import { checkRateLimit } from "@/lib/rate-limit";

/** Setting up a duel asks Codeforces, whose allowance everybody shares, so one member cannot spend it all. */
export function tooManySetups(userId: string, what: "check" | "create", perMinute: number) {
  const { ok, retryAfterSeconds } = checkRateLimit(`duel-${what}:${userId}`, perMinute, 60_000);
  if (ok) return null;
  return NextResponse.json(
    { error: "That was a lot at once. Wait a minute and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
  );
}

export function duelFailure(err: unknown) {
  if (err instanceof DuelError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error("[duels] error:", err);
  return NextResponse.json({ error: "The duel could not be loaded. Try again in a minute." }, { status: 500 });
}

// src/lib/duel-http.ts
import { NextResponse } from "next/server";
import { DuelError } from "@/lib/duel-problems";

export function duelFailure(err: unknown) {
  if (err instanceof DuelError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error("[duels] error:", err);
  return NextResponse.json({ error: "The duel could not be loaded. Try again in a minute." }, { status: 500 });
}

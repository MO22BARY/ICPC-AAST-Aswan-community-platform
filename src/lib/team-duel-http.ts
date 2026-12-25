// src/lib/team-duel-http.ts
import { NextResponse } from "next/server";
import { TeamDuelError } from "@/lib/team-duel-store";

export function teamDuelFailure(err: unknown) {
  if (err instanceof TeamDuelError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error("[/api/team-duels] error:", err);
  return NextResponse.json({ error: "The team duel could not be loaded." }, { status: 500 });
}

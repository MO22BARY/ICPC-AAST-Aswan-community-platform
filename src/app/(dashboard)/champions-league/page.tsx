// src/app/(dashboard)/champions-league/page.tsx
import { ChampionsLeagueClient } from "@/components/champions/ChampionsLeagueClient";
import { pageTitle } from "@/config/community";

export const metadata = {
  title: pageTitle("Champions League"),
  description: "18 players, one league table and one cup, judged live by Codeforces.",
};

// Signed-in only: src/middleware.ts guards the route and the (dashboard) layout re-checks.
export default function ChampionsLeaguePage() {
  return <ChampionsLeagueClient />;
}

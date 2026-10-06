// src/app/scoreboard/page.tsx
import { redirect } from "next/navigation";

export const metadata = {
  title: "Community Scoreboard & Standings | ICPC AAST Aswan",
  description:
    "Live community leaderboard ranking trainees strictly by total XP earned across training sheets, lab attendance, contests, and puzzles.",
};

export default function PublicScoreboardPage() {
  redirect("/?tab=scoreboard");
}

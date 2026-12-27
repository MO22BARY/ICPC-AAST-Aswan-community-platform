// src/app/scoreboard/page.tsx
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/community";

export const metadata = {
  title: pageTitle("Community Scoreboard & Standings"),
  description:
    "Live community leaderboard ranking trainees strictly by the XP they earn from training sheets, lab attendance, duels and daily puzzles.",
};

export default function PublicScoreboardPage() {
  redirect("/?tab=scoreboard");
}

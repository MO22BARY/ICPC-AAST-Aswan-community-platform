// src/app/(dashboard)/scoreboard/page.tsx
import { MasterScoreboard } from "@/components/master-plan/MasterScoreboard";
import { INITIAL_MASTER_TRAINEES, INITIAL_MASTER_TRANSACTIONS } from "@/lib/master-plan-data";

export const metadata = {
  title: "ICPC AAST Aswan Scoreboard | Final Master Plan",
  description: "Official ICPC AAST Aswan Community XP Scoreboard and Leaderboard",
};

export default async function ScoreboardPage() {
  // The Codeforces chrome (header, tab nav, 1240px container, footer) comes
  // from the (dashboard) layout's DashboardShell — only the content here.
  return (
    <div className="space-y-5">
      <MasterScoreboard
        trainees={INITIAL_MASTER_TRAINEES}
        transactions={INITIAL_MASTER_TRANSACTIONS}
      />
    </div>
  );
}

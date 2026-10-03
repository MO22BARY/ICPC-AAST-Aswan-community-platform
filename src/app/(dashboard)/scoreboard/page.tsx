// src/app/(dashboard)/scoreboard/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { MasterScoreboard } from "@/components/master-plan/MasterScoreboard";
import { INITIAL_MASTER_TRAINEES, INITIAL_MASTER_TRANSACTIONS } from "@/lib/master-plan-data";
import Link from "next/link";
import { CodeforcesBarsLogo } from "@/components/codeforces/CodeforcesBarsLogo";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  title: "ICPC AAST Aswan Scoreboard | Final Master Plan",
  description: "Official ICPC AAST Aswan Community XP Scoreboard and Leaderboard",
};

export default async function ScoreboardPage() {
  return (
    <div className="min-h-screen bg-[#f7f7f7] dark:bg-[#0d0e12] text-zinc-900 dark:text-zinc-100 font-sans p-4 sm:p-6">
      <div className="max-w-[1240px] mx-auto space-y-5">
        {/* Codeforces Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-zinc-900 p-3.5 rounded border border-gray-300 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center gap-3">
            <CodeforcesBarsLogo />
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-100 flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </Link>
          </div>
        </div>

        {/* Master Scoreboard Component */}
        <MasterScoreboard
          trainees={INITIAL_MASTER_TRAINEES}
          transactions={INITIAL_MASTER_TRANSACTIONS}
        />
      </div>
    </div>
  );
}

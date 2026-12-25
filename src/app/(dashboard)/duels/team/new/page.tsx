import { TeamDuelForm } from "@/components/duels/team/TeamDuelForm";

export const metadata = { title: "New team duel | ICPC AAST Aswan" };

// Signed-in only: src/middleware.ts guards everything under /duels.
export default function NewTeamDuelPage() {
  return <TeamDuelForm />;
}

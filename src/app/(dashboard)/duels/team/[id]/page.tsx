import { TeamDuelRoom } from "@/components/duels/team/TeamDuelRoom";

export const metadata = { title: "Team duel | ICPC AAST Aswan" };

// Signed-in only: src/middleware.ts guards everything under /duels.
export default function TeamDuelPage({ params }: { params: { id: string } }) {
  return <TeamDuelRoom duelId={params.id} />;
}

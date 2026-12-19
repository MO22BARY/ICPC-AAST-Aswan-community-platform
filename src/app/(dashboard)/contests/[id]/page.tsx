// src/app/(dashboard)/contests/[id]/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { ContestRoomClient } from "@/components/contests/ContestRoomClient";

export const metadata = {
  title: "Live Contest Room | ICPC AAST Aswan",
};

export const dynamic = "force-dynamic";

export default async function ContestRoomPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect(`/login?callbackUrl=${encodeURIComponent(`/contests/${params.id}`)}`);

  return <ContestRoomClient contestId={params.id} />;
}

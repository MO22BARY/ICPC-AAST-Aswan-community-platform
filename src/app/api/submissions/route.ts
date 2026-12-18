import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SubmissionVerdict } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const submissions = await prisma.submission.findMany({
    where: { verdict: SubmissionVerdict.AC },
    orderBy: { solvedAt: "desc" },
    take: 20,
    select: {
      id: true,
      problemId: true,
      problemName: true,
      problemRating: true,
      solvedAt: true,
      user: { select: { cfHandle: true, squad: { select: { name: true } } } },
    },
  });

  return NextResponse.json({
    submissions: submissions.map((submission) => ({
      id: submission.id,
      handle: submission.user.cfHandle || "Unknown",
      problem: submission.problemId,
      title: submission.problemName,
      rating: submission.problemRating ?? null,
      timestamp: submission.solvedAt.toISOString(),
      squad: submission.user.squad?.name || "Unassigned",
    })),
  });
}

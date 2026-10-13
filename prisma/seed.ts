// prisma/seed.ts
// Production-ready seed script: Creates the primary Admin account and
// idempotently installs curated learning content for a fresh deployment.
//
// Usage: npx ts-node prisma/seed.ts or npm run db:seed

import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { INITIAL_MASTER_MATERIALS, INITIAL_MASTER_PUZZLES } from "../src/lib/master-plan-data";
import { getServerTimeDate } from "../src/lib/server-time";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database for production...");

  const adminEmail = process.env.ADMIN_EMAIL || "admin@icpc-aast.com";
  const rawPassword = process.env.ADMIN_PASSWORD || "Password123!";
  const passwordHash = await bcrypt.hash(rawPassword, 12);

  // ---------- Primary Admin Account ONLY ----------
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: Role.ADMIN,
      passwordHash,
    },
    create: {
      name: "ICPC AAST Admin",
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
    },
  });

  for (const material of INITIAL_MASTER_MATERIALS) {
    await prisma.material.upsert({
      where: { level_week: { level: material.level, week: material.week } },
      update: {},
      create: {
        group: material.group,
        level: material.level,
        week: material.week,
        title: material.topic,
        description: material.description,
        slidesUrl: material.slidesUrl,
        recordUrl: material.recordUrl,
        tips: JSON.stringify(material.tips),
        mcqQuestion: material.mcqQuestion,
        mcqOptions: material.mcqOptions,
        mcqAnswer: material.mcqAnswer,
        xpReward: material.xpReward,
      },
    });
  }

  const today = getServerTimeDate().toISOString().slice(0, 10);
  const defaultPuzzle = INITIAL_MASTER_PUZZLES[0];
  await prisma.dailyPuzzle.upsert({
    where: { date: today },
    update: {},
    create: {
      date: today,
      title: defaultPuzzle.title,
      category: defaultPuzzle.category,
      question: defaultPuzzle.question,
      codeSnippet: defaultPuzzle.codeSnippet,
      options: defaultPuzzle.options,
      correctAnswer: defaultPuzzle.correctAnswer,
      explanation: defaultPuzzle.explanation,
      xpReward: defaultPuzzle.xpReward,
    },
  });

  console.log("Database seed complete (Clean Production State):");
  console.log(`  Admin Email:    ${admin.email}`);
  console.log(`  Admin Role:     ${admin.role}`);
  console.log(`  Demo Trainees:  None (0 created)`);
  console.log(`  Curated Materials: ${INITIAL_MASTER_MATERIALS.length} available`);
  console.log(`  Daily Puzzle: ${today}`);
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

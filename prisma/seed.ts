// prisma/seed.ts
// Production-ready seed script: Creates only the primary Admin account
// Removes all dummy trainees, mock tasks, and dummy squads.
//
// Usage: npx ts-node prisma/seed.ts or npm run db:seed

import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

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

  console.log("Database seed complete (Clean Production State):");
  console.log(`  Admin Email:    ${admin.email}`);
  console.log(`  Admin Role:     ${admin.role}`);
  console.log(`  Dummy Trainees: None (0 created)`);
  console.log(`  Dummy Tasks:    None (0 created)`);
  console.log(`  Dummy Rooms:    None (0 created)`);
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

// prisma/seed.ts
// Production-ready seed script: Creates only the administrator account.
//
// Usage: npx ts-node prisma/seed.ts or npm run db:seed

import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database for production...");

  const adminEmail = process.env.ADMIN_EMAIL;
  const rawPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME;
  if (!adminEmail || !rawPassword || !adminName) {
    throw new Error("ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_NAME must be set before seeding.");
  }
  const passwordHash = await bcrypt.hash(rawPassword, 12);

  // ---------- Primary Admin Account ONLY ----------
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: Role.ADMIN,
      passwordHash,
      emailVerified: true,
    },
    create: {
      username: adminEmail.split("@")[0].replace(/[^A-Za-z0-9_]/g, "_").slice(0, 30),
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
      emailVerified: true,
    },
  });

  console.log("Database seed complete (Clean Production State):");
  console.log(`  Admin Email:    ${admin.email}`);
  console.log(`  Admin Role:     ${admin.role}`);
  console.log(`  Demo Trainees:  None (0 created)`);
  console.log("  Curated Materials: 0 seeded");
  console.log("  Daily Puzzle: 0 seeded");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

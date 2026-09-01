// prisma/seed.ts
// Seeds a minimal but realistic dataset: one Admin, one Mentor leading one
// Squad with two Trainees, a GLOBAL roadmap sheet (Level 1), and a SQUAD
// sheet targeting Graph Theory. Safe to re-run — uses upsert everywhere.
//
// Usage: npm run db:seed

import { PrismaClient, Role, Visibility, Platform } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  const passwordHash = await bcrypt.hash("Password123!", 12);

  // ---------- Users ----------
  const admin = await prisma.user.upsert({
    where: { email: "admin@icpc-aast.com" },
    update: {},
    create: {
      name: "ICPC AAST Admin",
      email: "admin@icpc-aast.com",
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const mentor = await prisma.user.upsert({
    where: { email: "mentor@icpc-aast.com" },
    update: {},
    create: {
      name: "Sara Mentor",
      email: "mentor@icpc-aast.com",
      passwordHash,
      role: Role.MENTOR,
    },
  });

  // ---------- Squad ----------
  const squad = await prisma.squad.upsert({
    where: { name: "Graph Gladiators" },
    update: {},
    create: {
      name: "Graph Gladiators",
      description: "Squad focused on graph theory and shortest-path mastery.",
      mentorId: mentor.id,
    },
  });

  const trainee1 = await prisma.user.upsert({
    where: { email: "trainee1@icpc-aast.com" },
    update: { squadId: squad.id },
    create: {
      name: "Ahmed Trainee",
      email: "trainee1@icpc-aast.com",
      passwordHash,
      role: Role.TRAINEE,
      squadId: squad.id,
    },
  });

  const trainee2 = await prisma.user.upsert({
    where: { email: "trainee2@icpc-aast.com" },
    update: { squadId: squad.id },
    create: {
      name: "Mona Trainee",
      email: "trainee2@icpc-aast.com",
      passwordHash,
      role: Role.TRAINEE,
      squadId: squad.id,
    },
  });

  // ---------- Sample Codeforces handles (adjust/remove for real users) ----------
  await prisma.platformHandle.upsert({
    where: { userId_platform: { userId: trainee1.id, platform: Platform.CODEFORCES } },
    update: {},
    create: {
      userId: trainee1.id,
      platform: Platform.CODEFORCES,
      handle: "tourist", // placeholder handle for demo purposes
    },
  });

  // ---------- GLOBAL roadmap sheet (Level 1) ----------
  const existingGlobalSheet = await prisma.sheet.findFirst({
    where: { title: "Level 1: Beginner Foundations", visibility: Visibility.GLOBAL },
  });

  const globalSheet =
    existingGlobalSheet ??
    (await prisma.sheet.create({
      data: {
        title: "Level 1: Beginner Foundations",
        description: "Core problem-solving fundamentals every trainee must complete.",
        visibility: Visibility.GLOBAL,
        level: 1,
        createdById: admin.id,
        tasks: {
          create: [
            {
              title: "Watermelon",
              problemUrl: "https://codeforces.com/problemset/problem/4/A",
              platform: Platform.CODEFORCES,
              rating: 800,
              order: 0,
            },
            {
              title: "Team",
              problemUrl: "https://codeforces.com/problemset/problem/231/A",
              platform: Platform.CODEFORCES,
              rating: 800,
              order: 1,
            },
            {
              title: "Way Too Long Words",
              problemUrl: "https://codeforces.com/problemset/problem/71/A",
              platform: Platform.CODEFORCES,
              rating: 800,
              order: 2,
            },
          ],
        },
      },
    }));

  // ---------- SQUAD sheet (Graph Theory weakness) ----------
  const existingSquadSheet = await prisma.sheet.findFirst({
    where: { title: "Graph Theory Bootcamp", squadId: squad.id },
  });

  const squadSheet =
    existingSquadSheet ??
    (await prisma.sheet.create({
      data: {
        title: "Graph Theory Bootcamp",
        description: "Targeted sheet for the squad's identified graph theory weakness.",
        visibility: Visibility.SQUAD,
        squadId: squad.id,
        createdById: mentor.id,
        tasks: {
          create: [
            {
              title: "Reachability from the Capital",
              problemUrl: "https://codeforces.com/problemset/problem/999/E",
              platform: Platform.CODEFORCES,
              rating: 2000,
              order: 0,
            },
            {
              title: "Fansubs",
              problemUrl: "https://codeforces.com/problemset/problem/196/B",
              platform: Platform.CODEFORCES,
              rating: 2100,
              order: 1,
            },
          ],
        },
      },
    }));

  console.log("Seed complete:");
  console.log(`  Admin:    admin@icpc-aast.com   / Password123!`);
  console.log(`  Mentor:   mentor@icpc-aast.com  / Password123!`);
  console.log(`  Trainee1: trainee1@icpc-aast.com / Password123! (squad: ${squad.name})`);
  console.log(`  Trainee2: trainee2@icpc-aast.com / Password123! (squad: ${squad.name})`);
  console.log(`  Global sheet: ${globalSheet.title}`);
  console.log(`  Squad sheet:  ${squadSheet.title}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

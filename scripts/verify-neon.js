// scripts/verify-neon.js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function verify() {
  console.log("--------------------------------------------------");
  console.log("  ICPC AAST Aswan — Live Neon Database Health Check");
  console.log("--------------------------------------------------");

  const users = await prisma.user.findMany({
    select: { id: true, name: true, role: true, totalXp: true },
    take: 50,
  });
  const totalUsers = await prisma.user.count();
  console.log(`\n✓ Found ${totalUsers} Users in Neon (showing up to 50):`);
  users.forEach((u) => console.log(`  - [${u.role}] ${u.name} (XP: ${u.totalXp})`));

  const squads = await prisma.squad.findMany({
    include: { _count: { select: { members: true } } },
  });
  console.log(`\n✓ Found ${squads.length} Squads in Neon:`);
  squads.forEach((sq) => console.log(`  - ${sq.name} (${sq._count.members} trainees enrolled)`));

  const sheets = await prisma.sheet.findMany({
    include: { tasks: true },
  });
  console.log(`\n✓ Found ${sheets.length} Sheets in Neon:`);
  sheets.forEach((sh) => console.log(`  - [Level ${sh.level}] ${sh.title} (${sh.tasks.length} tasks)`));

  const handles = await prisma.platformHandle.findMany();
  console.log(`\n✓ Found ${handles.length} Linked Platform Handles:`);
  handles.forEach((h) => console.log(`  - ${h.platform}: @${h.handle} (User ID: ${h.userId})`));

  await prisma.$disconnect();
  console.log("\n==================================================");
  console.log("  LIVE NEON DATABASE IS 100% OPERATIONAL & VERIFIED");
  console.log("==================================================");
}

verify().catch((e) => {
  console.error("Neon connection verification error:", e);
  process.exit(1);
});

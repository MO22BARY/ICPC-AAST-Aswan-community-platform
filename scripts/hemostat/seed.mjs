// The people and groups the recorded traffic signs in as. Fixed ids, so both builds know the same
// members, and basic columns only, so an older build can be seeded with this same file.
import { createRequire } from "node:module";
import { join } from "node:path";

const [, , buildDir] = process.argv;
const { hostname } = new URL(process.env.DATABASE_URL);
if (hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("This seeds a throwaway local database only.");

// Prisma's client is generated for one schema, so it is taken from the build being seeded.
const require = createRequire(join(buildDir, "package.json"));
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();
if ((await prisma.user.count()) > 0) throw new Error("This database already holds people.");

const passwordHash = bcrypt.hashSync("test-password-1", 4);
await prisma.squad.createMany({
  data: [
    { id: "squad_one", name: "Lvl 1 Monday" },
    { id: "squad_two", name: "Lvl 2 Monday" },
  ],
});

const PEOPLE = [
  ["admin", "ADMIN", null],
  ["operation", "OPERATION", null],
  ["training", "TRAINING", null],
  ["scientific", "SCIENTIFIC", null],
  ["one", "TRAINEE", "squad_one"],
  ["two", "TRAINEE", "squad_two"],
  ["newcomer", "TRAINEE", null],
  ["unverified", "TRAINEE", "squad_one"],
  // Enough people for a query that runs once per member to show up.
  ...Array.from({ length: 24 }, (_, n) => [`member${n}`, "TRAINEE", n % 2 ? "squad_one" : "squad_two"]),
];
await prisma.user.createMany({
  data: PEOPLE.map(([key, role, squadId], n) => ({
    id: `user_${key}`,
    username: `hs_${key}`,
    name: `Test ${key}`,
    email: `hs_${key}@example.com`,
    passwordHash,
    role,
    squadId,
    cfHandle: `hs_${key}`,
    isVerified: key !== "unverified",
    createdAt: new Date(Date.UTC(2026, 0, 1 + n)),
  })),
});
await prisma.$disconnect();

import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
import { PACKAGE_FEATURES, PACKAGE_QUOTA } from "../src/lib/config";

const prisma = new PrismaClient();

function hashPassword(pw: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
}

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "admin123";
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@cpns.test";

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
      name: "Administrator",
      role: "ADMIN",
    },
  });

  const packages = [
    { code: "lite", name: "Lite", features: PACKAGE_FEATURES.lite, quota: PACKAGE_QUOTA.lite },
    { code: "basic", name: "Basic", features: PACKAGE_FEATURES.basic, quota: PACKAGE_QUOTA.basic },
    { code: "pro", name: "Pro", features: PACKAGE_FEATURES.pro, quota: PACKAGE_QUOTA.pro },
  ];
  for (const p of packages) {
    await prisma.package.upsert({
      where: { code: p.code },
      update: { features: JSON.stringify(p.features), quota: p.quota },
      create: { code: p.code, name: p.name, features: JSON.stringify(p.features), quota: p.quota },
    });
  }

  await prisma.exam.upsert({
    where: { slug: "tryout-skd-1" },
    update: {},
    create: {
      slug: "tryout-skd-1",
      title: "Tryout SKD Simulasi 1",
      description: "Simulasi CAT SKD: TWK 30 soal, TIU 35 soal, TKP 45 soal.",
      config: JSON.stringify({
        twk: { count: 30, durationMin: 30 },
        tiu: { count: 35, durationMin: 40 },
        tkp: { count: 45, durationMin: 40 },
      }),
      published: true,
    },
  });

  console.log("seeded: admin, 3 packages, 1 exam");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

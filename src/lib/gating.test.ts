import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  getActiveUserPackage,
  canStartAttempt,
  canUseFeature,
  consumeQuota,
} from "./gating";

const prisma = new PrismaClient();

let userId = 0;
let liteId = 0;
let proId = 0;

async function ensurePackages() {
  const feats: Record<string, string[]> = {
    lite: ["answer_key"],
    basic: ["answer_key", "written_discussion", "score_graph"],
    pro: ["answer_key", "written_discussion", "score_graph", "ai_analysis"],
  };
  for (const code of ["lite", "basic", "pro"]) {
    await prisma.package.upsert({
      where: { code },
      update: { features: JSON.stringify(feats[code]) },
      create: { code, name: code, quota: 10, features: JSON.stringify(feats[code]) },
    });
  }
}

async function setup() {
  await ensurePackages();
  const u = await prisma.user.create({
    data: {
      email: `g${Date.now()}-${Math.random()}@test`,
      passwordHash: "x:y",
      name: "Peserta Uji",
      role: "PESERTA",
    },
  });
  userId = u.id;
  liteId = (await prisma.package.findUnique({ where: { code: "lite" } }))!.id;
  proId = (await prisma.package.findUnique({ where: { code: "pro" } }))!.id;
}

beforeEach(async () => {
  await prisma.answerEvent.deleteMany();
  await prisma.attemptQuestion.deleteMany();
  await prisma.attempt.deleteMany();
  await prisma.userPackage.deleteMany();
  await prisma.user.deleteMany({ where: { role: "PESERTA", email: { contains: "@test" } } });
  await setup();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("gating", () => {
  test("paket aktif kuota 1 -> ok; setelah consume -> quota_zero", async () => {
    await prisma.userPackage.create({
      data: { userId, packageId: liteId, quotaRemaining: 1, active: true },
    });
    expect(await canStartAttempt(prisma, userId)).toEqual({ ok: true });
    const up = await getActiveUserPackage(prisma, userId);
    expect(await consumeQuota(prisma, up!.id)).toBe(true);
    expect(await canStartAttempt(prisma, userId)).toEqual({ ok: false, reason: "quota_zero" });
    expect((await getActiveUserPackage(prisma, userId))!.quotaRemaining).toBe(0);
  });

  test("expiresAt kemarin -> expired", async () => {
    const yesterday = new Date(Date.now() - 24 * 3600 * 1000);
    await prisma.userPackage.create({
      data: { userId, packageId: liteId, quotaRemaining: 5, active: true, expiresAt: yesterday },
    });
    expect(await canStartAttempt(prisma, userId)).toEqual({ ok: false, reason: "expired" });
    expect(await getActiveUserPackage(prisma, userId)).toBeNull();
  });

  test("tanpa UserPackage -> no_package", async () => {
    expect(await canStartAttempt(prisma, userId)).toEqual({ ok: false, reason: "no_package" });
  });

  test("canUseFeature: lite tidak punya ai_analysis, pro punya", async () => {
    await prisma.userPackage.create({
      data: { userId, packageId: liteId, quotaRemaining: 1, active: true },
    });
    expect(await canUseFeature(prisma, userId, "ai_analysis")).toBe(false);
    expect(await canUseFeature(prisma, userId, "answer_key")).toBe(true);
    await prisma.userPackage.updateMany({ where: { userId }, data: { active: false } });
    await prisma.userPackage.create({
      data: { userId, packageId: proId, quotaRemaining: 5, active: true },
    });
    expect(await canUseFeature(prisma, userId, "ai_analysis")).toBe(true);
  });

  test("consumeQuota saat 0 -> false dan nilai tetap 0", async () => {
    const up = await prisma.userPackage.create({
      data: { userId, packageId: liteId, quotaRemaining: 0, active: true },
    });
    expect(await consumeQuota(prisma, up.id)).toBe(false);
    expect((await prisma.userPackage.findUnique({ where: { id: up.id } }))!.quotaRemaining).toBe(0);
  });
});

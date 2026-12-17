import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { PrismaClient } from "@prisma/client";
import { drawAttemptQuestions, InsufficientBankError } from "./draw";
import type { ExamConfig } from "./config";

const prisma = new PrismaClient();

let qid = 0;
async function seedQuestion(subtes: "TWK" | "TIU" | "TKP", hots = false) {
  qid += 1;
  return prisma.question.create({
    data: {
      subtes,
      category: `cat-${subtes}`,
      contentMd: `soal ${subtes} nomor ${qid}`,
      hots,
      images: "[]",
      options: JSON.stringify([{ key: "A", text: "a" }, { key: "B", text: "b" }]),
      answerKey: subtes === "TKP" ? null : "A",
      optionScores: subtes === "TKP" ? JSON.stringify({ A: 5, B: 0 }) : null,
      contentHash: `hash-${qid}`,
    },
  });
}

const cfg: ExamConfig = {
  twk: { count: 2, durationMin: 30 },
  tiu: { count: 2, durationMin: 40 },
  tkp: { count: 2, durationMin: 40 },
};

beforeEach(async () => {
  await prisma.answerEvent.deleteMany();
  await prisma.attemptQuestion.deleteMany();
  await prisma.attempt.deleteMany();
  await prisma.question.deleteMany();
  qid = 0;
  for (const s of ["TWK", "TIU", "TKP"] as const) {
    for (let i = 0; i < 5; i++) await seedQuestion(s);
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("drawAttemptQuestions", () => {
  test("mengambil sesuai count per subtes, blok TWK dulu, tanpa duplikat, deterministik dengan rng stub", async () => {
    // rng stub: selalu memilih elemen pertama dari sisa array
    const rng = () => 0;
    const drawn = await drawAttemptQuestions(prisma as never, cfg, rng);
    expect(drawn).toHaveLength(6);
    expect(drawn.filter((d) => d.subtes === "TWK").map((d) => d.order)).toEqual([1, 2]);
    expect(drawn.filter((d) => d.subtes === "TIU").map((d) => d.order)).toEqual([3, 4]);
    expect(drawn.filter((d) => d.subtes === "TKP").map((d) => d.order)).toEqual([5, 6]);
    const ids = drawn.map((d) => d.questionId);
    expect(new Set(ids).size).toBe(6);
    // deterministik: panggilan kedua dengan rng sama -> id sama
    const drawn2 = await drawAttemptQuestions(prisma as never, cfg, rng);
    expect(drawn2.map((d) => d.questionId)).toEqual(ids);
  });

  test("bank kurang -> InsufficientBankError tanpa insert", async () => {
    await prisma.question.deleteMany({ where: { subtes: "TWK" } });
    await seedQuestion("TWK"); // tinggal 1, butuh 2
    await expect(drawAttemptQuestions(prisma as never, cfg)).rejects.toThrowError(InsufficientBankError);
    // Tidak ada AttemptQuestion tersisa di DB (belum pernah ada insert dalam draw)
    expect(await prisma.attemptQuestion.count()).toBe(0);
  });
});

describe("komposisi HOTS", () => {
  test("hotsPercent 50: 2 soal TWK = 1 HOTS + 1 non-HOTS", async () => {
    const twk = await prisma.question.findMany({ where: { subtes: "TWK" }, orderBy: { id: "asc" } });
    await prisma.question.updateMany({ where: { id: { in: twk.slice(0, 2).map((q) => q.id) } }, data: { hots: true } });
    await prisma.question.updateMany({ where: { id: { in: twk.slice(2).map((q) => q.id) } }, data: { hots: false } });

    const hotsCfg: ExamConfig = {
      twk: { count: 2, durationMin: 30 },
      tiu: { count: 0, durationMin: 40 },
      tkp: { count: 0, durationMin: 40 },
      hotsPercent: 50,
    };
    const drawn = await drawAttemptQuestions(prisma as never, hotsCfg);
    expect(drawn).toHaveLength(2);
    const flags = await prisma.question.findMany({
      where: { id: { in: drawn.map((d) => d.questionId) } },
      select: { hots: true },
    });
    expect(flags.filter((q) => q.hots)).toHaveLength(1);
    expect(flags.filter((q) => !q.hots)).toHaveLength(1);
  });

  test("HOTS kurang -> InsufficientBankError dengan pesan Soal HOTS", async () => {
    await prisma.question.updateMany({ where: { subtes: "TIU" }, data: { hots: false } });
    const first = await prisma.question.findFirst({ where: { subtes: "TIU" } });
    await prisma.question.update({ where: { id: first!.id }, data: { hots: true } });
    const hotsCfg: ExamConfig = {
      twk: { count: 0, durationMin: 30 },
      tiu: { count: 2, durationMin: 40 },
      tkp: { count: 0, durationMin: 40 },
      hotsPercent: 100,
    };
    await expect(drawAttemptQuestions(prisma as never, hotsCfg)).rejects.toThrowError(/Soal HOTS TIU kurang/);
  });

  test("hotsPercent 0 / tidak diset -> komposisi acak biasa (tidak wajib HOTS)", async () => {
    const drawn = await drawAttemptQuestions(prisma as never, cfg);
    expect(drawn).toHaveLength(6);
  });
});

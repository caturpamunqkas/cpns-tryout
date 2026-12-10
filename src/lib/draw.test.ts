import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { PrismaClient } from "@prisma/client";
import { drawAttemptQuestions, InsufficientBankError } from "./draw";
import type { ExamConfig } from "./config";

const prisma = new PrismaClient();

let qid = 0;
async function seedQuestion(subtes: "TWK" | "TIU" | "TKP") {
  qid += 1;
  return prisma.question.create({
    data: {
      subtes,
      category: `cat-${subtes}`,
      contentMd: `soal ${subtes} nomor ${qid}`,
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

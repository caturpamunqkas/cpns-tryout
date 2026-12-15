import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  startAttempt,
  enterSubtes,
  submitAnswer,
  finishAttempt,
  getRunnerState,
  DeadlinePassedError,
  SubtesOrderError,
} from "./engine";

const prisma = new PrismaClient();

let userId = 0;
let examId = 0;
let liteId = 0;
let qid = 0;

const CFG = { twk: { count: 2, durationMin: 30 }, tiu: { count: 2, durationMin: 40 }, tkp: { count: 2, durationMin: 40 } };

async function seedBank() {
  for (const s of ["TWK", "TIU", "TKP"] as const) {
    for (let i = 0; i < 3; i++) {
      qid += 1;
      await prisma.question.create({
        data: {
          subtes: s,
          category: `c-${s}`,
          contentMd: `soal ${qid}`,
          images: "[]",
          options: JSON.stringify([{ key: "A", text: "a" }, { key: "B", text: "b" }]),
          answerKey: s === "TKP" ? null : "A",
          optionScores: s === "TKP" ? JSON.stringify({ A: 5, B: 1 }) : null,
          contentHash: `h-${qid}-${Date.now()}-${Math.random()}`,
        },
      });
    }
  }
}

async function freshUser(quota = 5) {
  const u = await prisma.user.create({
    data: {
      email: `e${Date.now()}-${Math.random()}@test`,
      passwordHash: "x:y",
      name: "Peserta",
      role: "PESERTA",
      packages: { create: { packageId: liteId, quotaRemaining: quota, active: true } },
    },
  });
  return u.id;
}

beforeEach(async () => {
  await prisma.answerEvent.deleteMany();
  await prisma.attemptQuestion.deleteMany();
  await prisma.attempt.deleteMany();
  await prisma.userPackage.deleteMany();
  await prisma.user.deleteMany({ where: { role: "PESERTA", email: { contains: "@test" } } });
  await prisma.question.deleteMany();
  await prisma.exam.deleteMany();
  qid = 0;
  const lite = await prisma.package.upsert({
    where: { code: "lite" },
    update: {},
    create: { code: "lite", name: "Lite", quota: 10, features: JSON.stringify(["answer_key"]) },
  });
  liteId = lite.id;
  await seedBank();
  const exam = await prisma.exam.create({
    data: { slug: `exam-${Date.now()}`, title: "Tryout Uji", config: JSON.stringify(CFG), published: true },
  });
  examId = exam.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("startAttempt", () => {
  test("mengurangi kuota dan membuat AttemptQuestion sesuai count", async () => {
    userId = await freshUser(5);
    const attempt = await startAttempt(prisma, userId, examId);
    expect(await prisma.attemptQuestion.count({ where: { attemptId: attempt.id } })).toBe(6);
    const up = await prisma.userPackage.findFirst({ where: { userId } });
    expect(up!.quotaRemaining).toBe(4);
    const state = JSON.parse(attempt.subtesState);
    expect(state.map((s: { subtes: string; status: string }) => `${s.subtes}:${s.status}`)).toEqual([
      "TWK:LOCKED", "TIU:LOCKED", "TKP:LOCKED",
    ]);
  });

  test("bank kurang -> throw dan kuota tetap", async () => {
    userId = await freshUser(5);
    await prisma.question.deleteMany({ where: { subtes: "TKP" } });
    await expect(startAttempt(prisma, userId, examId)).rejects.toThrowError(/TKP/);
    const up = await prisma.userPackage.findFirst({ where: { userId } });
    expect(up!.quotaRemaining).toBe(5);
    expect(await prisma.attempt.count()).toBe(0);
  });

  test("kuota 0 -> throw", async () => {
    userId = await freshUser(0);
    await expect(startAttempt(prisma, userId, examId)).rejects.toThrowError(/Kuota/);
    expect(await prisma.attempt.count()).toBe(0);
  });
});

describe("enterSubtes & submitAnswer", () => {
  test("enter TIU sebelum TWK -> SubtesOrderError", async () => {
    userId = await freshUser();
    const attempt = await startAttempt(prisma, userId, examId);
    await expect(enterSubtes(prisma, attempt.id, "TIU")).rejects.toThrowError(SubtesOrderError);
  });

  test("enter TWK -> deadline = enteredAt + duration; submit lewat deadline -> DeadlinePassedError", async () => {
    userId = await freshUser();
    const attempt = await startAttempt(prisma, userId, examId);
    const t0 = Date.now();
    await enterSubtes(prisma, attempt.id, "TWK", t0);
    const fresh = await prisma.attempt.findUnique({ where: { id: attempt.id } });
    const state = JSON.parse(fresh!.subtesState);
    const twk = state.find((s: { subtes: string }) => s.subtes === "TWK");
    expect(twk.deadline - twk.enteredAt).toBe(30 * 60 * 1000);

    const aq = await prisma.attemptQuestion.findFirst({ where: { attemptId: attempt.id, subtes: "TWK" } });
    // jawaban normal diterima
    await submitAnswer(prisma, attempt.id, aq!.id, "A", 5000, t0 + 6000);
    // lewat deadline -> error
    await expect(
      submitAnswer(prisma, attempt.id, aq!.id, "B", 1000, twk.deadline + 1000)
    ).rejects.toThrowError(DeadlinePassedError);
    // enter subtes berikutnya selesai lebih awal (early finish) -> sukses
    const r = await enterSubtes(prisma, attempt.id, "TIU", t0 + 1000);
    expect(r.subtes).toBe("TIU");
  });

  test("durationMs palsu di-clamp ke elapsed; ganti jawaban terdeteksi di server (changeCount + AnswerEvent)", async () => {
    userId = await freshUser();
    const attempt = await startAttempt(prisma, userId, examId);
    const t0 = Date.now();
    await enterSubtes(prisma, attempt.id, "TWK", t0);
    const aq = await prisma.attemptQuestion.findFirst({ where: { attemptId: attempt.id, subtes: "TWK" } });
    await submitAnswer(prisma, attempt.id, aq!.id, "A", 10_000, t0 + 4000); // clamp -> 4000
    let fresh = await prisma.attemptQuestion.findUnique({ where: { id: aq!.id } });
    expect(fresh!.durationMs).toBe(4000);
    expect(fresh!.finalChoice).toBe("A");
    expect(fresh!.changeCount).toBe(0);

    // ganti A -> B: server mendeteksi perubahan sendiri (tanpa changedFrom dari klien)
    await submitAnswer(prisma, attempt.id, aq!.id, "B", 1000, t0 + 9000);
    fresh = await prisma.attemptQuestion.findUnique({ where: { id: aq!.id } });
    expect(fresh!.finalChoice).toBe("B");
    expect(fresh!.changeCount).toBe(1);
    expect(await prisma.answerEvent.count({ where: { attemptQuestionId: aq!.id } })).toBe(1);

    // jawab ulang sama B -> bukan perubahan, changeCount tetap
    await submitAnswer(prisma, attempt.id, aq!.id, "B", 1000, t0 + 10000);
    fresh = await prisma.attemptQuestion.findUnique({ where: { id: aq!.id } });
    expect(fresh!.changeCount).toBe(1);
  });

  test("jawaban ke subtes salah (belum aktif) -> AttemptStateError", async () => {
    const { AttemptStateError } = await import("./engine");
    userId = await freshUser();
    const attempt = await startAttempt(prisma, userId, examId);
    const aq = await prisma.attemptQuestion.findFirst({ where: { attemptId: attempt.id, subtes: "TKP" } });
    await expect(submitAnswer(prisma, attempt.id, aq!.id, "A", 1000, Date.now())).rejects.toThrowError(AttemptStateError);
  });
});

describe("finishAttempt & getRunnerState", () => {
  test("finish mengisi skor dan status FINISHED; skor sesuai manual", async () => {
    userId = await freshUser();
    const attempt = await startAttempt(prisma, userId, examId);
    const t0 = Date.now();
    await enterSubtes(prisma, attempt.id, "TWK", t0);
    const twkQs = await prisma.attemptQuestion.findMany({ where: { attemptId: attempt.id, subtes: "TWK" }, orderBy: { order: "asc" } });
    await submitAnswer(prisma, attempt.id, twkQs[0].id, "A", 1000, t0 + 1000); // benar -> 5
    await submitAnswer(prisma, attempt.id, twkQs[1].id, "B", 1000, t0 + 2000); // salah -> 0

    // paksa TWK selesai lalu TIU: gunakan force deadline lewat enterSubtes dengan waktu melewati deadline
    await enterSubtes(prisma, attempt.id, "TIU", t0 + 31 * 60 * 1000);
    const tiuQs = await prisma.attemptQuestion.findMany({ where: { attemptId: attempt.id, subtes: "TIU" }, orderBy: { order: "asc" } });
    await submitAnswer(prisma, attempt.id, tiuQs[0].id, "A", 1000, t0 + 31 * 60 * 1000 + 1000); // benar -> 5

    await enterSubtes(prisma, attempt.id, "TKP", t0 + 72 * 60 * 1000);
    const tkpQs = await prisma.attemptQuestion.findMany({ where: { attemptId: attempt.id, subtes: "TKP" }, orderBy: { order: "asc" } });
    await submitAnswer(prisma, attempt.id, tkpQs[0].id, "A", 1000, t0 + 72 * 60 * 1000 + 1000); // skor 5
    await submitAnswer(prisma, attempt.id, tkpQs[1].id, "B", 1000, t0 + 72 * 60 * 1000 + 2000); // skor 1

    const score = await finishAttempt(prisma, attempt.id, t0 + 113 * 60 * 1000);
    expect(score.raw.TWK).toBe(5);
    expect(score.raw.TIU).toBe(5);
    expect(score.raw.TKP).toBe(6);
    expect(score.normalized.TWK).toBeCloseTo(3.3, 1);
    expect(score.normalized.TIU).toBeCloseTo(2.9, 1);
    expect(score.normalized.TKP).toBeCloseTo(2.7, 1);
    expect(score.pass.TWK).toBe(false);
    expect(score.passedAll).toBe(false);

    const fin = await prisma.attempt.findUnique({ where: { id: attempt.id } });
    expect(fin!.status).toBe("FINISHED");
    expect(fin!.scoreFinal).not.toBeNull();
    expect(fin!.finishedAt).not.toBeNull();
  });

  test("getRunnerState tidak membocorkan answerKey/optionScores/discussionMd, dan hanya soal subtes aktif", async () => {
    userId = await freshUser();
    const attempt = await startAttempt(prisma, userId, examId);
    await enterSubtes(prisma, attempt.id, "TWK", Date.now());
    const state = await getRunnerState(prisma, attempt.id, Date.now());
    const s = JSON.stringify(state);
    expect(s).not.toContain("answerKey");
    expect(s).not.toContain("optionScores");
    expect(s).not.toContain("discussionMd");
    expect(state.strictMode).toBe(false);
    // hanya soal TWK (aktif) yang terbaca; TIU/TKP masih LOCKED -> disembunyikan
    expect(state.questions.length).toBe(2);
    expect(state.questions.every((q) => q.subtes === "TWK")).toBe(true);
  });

  test("getRunnerState mengembalikan strictMode=true saat exam dikonfigurasi mode ketat", async () => {
    const strictExam = await prisma.exam.create({
      data: {
        slug: `strict-${Date.now()}`,
        title: "Tryout Ketat",
        config: JSON.stringify({ ...CFG, strictMode: true }),
        published: true,
      },
    });
    userId = await freshUser();
    const attempt = await startAttempt(prisma, userId, strictExam.id);
    const state = await getRunnerState(prisma, attempt.id, Date.now());
    expect(state.strictMode).toBe(true);
  });
});

describe("mode resmi (SKD KepmenPANRB 674/2026)", () => {
  test("semua subtes terbuka, deadline global, jawaban bebas subtes, lewat waktu auto-finish", async () => {
    const exam = await prisma.exam.create({
      data: {
        slug: `resmi-${Date.now()}`,
        title: "Tryout Resmi",
        config: JSON.stringify({ ...CFG, mode: "resmi", strictMode: true }),
        published: true,
      },
    });
    userId = await freshUser(5);
    const t0 = Date.now();
    const attempt = await startAttempt(prisma, userId, exam.id, t0);
    expect(attempt.mode).toBe("resmi");

    const st = JSON.parse(attempt.subtesState);
    expect(st.map((s: { status: string }) => s.status)).toEqual(["ACTIVE", "ACTIVE", "ACTIVE"]);
    const expectedDeadline = t0 + (30 + 40 + 40) * 60 * 1000;
    expect(st[0].deadline).toBe(expectedDeadline);
    expect(st[1].deadline).toBe(expectedDeadline);

    const state = await getRunnerState(prisma, attempt.id, t0 + 1000);
    expect(state.mode).toBe("resmi");
    expect(state.activeSubtes).toBeNull();
    expect(state.questions.length).toBe(6); // seluruh subtes terlihat
    expect(state.deadlineMs).toBe(expectedDeadline);

    // Jawab soal TKP tanpa masuk TWK/TIU lebih dulu
    const tkp = state.questions.find((q) => q.subtes === "TKP")!;
    await submitAnswer(prisma, attempt.id, tkp.id, "A", 3000, t0 + 5000);

    // Bebas berpindah subtes: enter tidak error & status tetap ACTIVE
    await expect(enterSubtes(prisma, attempt.id, "TIU", t0 + 6000)).resolves.toBeTruthy();
    await expect(enterSubtes(prisma, attempt.id, "TWK", t0 + 7000)).resolves.toBeTruthy();
    const stAfter = JSON.parse((await prisma.attempt.findUnique({ where: { id: attempt.id } }))!.subtesState);
    expect(stAfter.every((s: { status: string }) => s.status === "ACTIVE")).toBe(true);

    // Lewat deadline global -> auto-finish dan jawaban TKP (#5) ternilai
    const after = await getRunnerState(prisma, attempt.id, expectedDeadline + 60_000);
    expect(after.finished).toBe(true);
    const fin = await prisma.attempt.findUnique({ where: { id: attempt.id } });
    expect(fin!.status).toBe("FINISHED");
    expect(fin!.scoreTkp).toBe(5);
  });

  test("mode kasual tetap mengunci urutan subtes", async () => {
    userId = await freshUser(5);
    const attempt = await startAttempt(prisma, userId, examId);
    const state = await getRunnerState(prisma, attempt.id, Date.now());
    expect(state.mode).toBe("casual");
    expect(state.questions.every((q) => q.subtes === "TWK")).toBe(true);
  });
});

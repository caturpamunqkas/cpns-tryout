import type { PrismaClient, Prisma } from "@prisma/client";
import type { ExamConfig, Subtes } from "./config";
import { SUBTES_ORDER } from "./config";
import { drawAttemptQuestions } from "./draw";
import { canStartAttempt, getActiveUserPackage, consumeQuota } from "./gating";
import { scoreAttempt, type AttemptScore, type ScoreableQuestion } from "./scoring";
import type { PrismaTx } from "./db";

export class DeadlinePassedError extends Error {}
export class SubtesOrderError extends Error {}
export class AttemptStateError extends Error {}
export class GatingError extends Error {
  constructor(public reason: string) {
    super(reason === "no_package" ? "Tidak ada paket aktif" : reason === "expired" ? "Paket sudah kedaluwarsa" : "Kuota tryout habis");
  }
}

type AnyDb = PrismaClient | Prisma.TransactionClient;

interface SubtesState {
  subtes: Subtes;
  status: "LOCKED" | "ACTIVE" | "DONE";
  enteredAt?: number;
  deadline?: number;
  exitedAt?: number;
}

function parseState(attempt: { subtesState: string }): SubtesState[] {
  return JSON.parse(attempt.subtesState) as SubtesState[];
}

function cfgKey(subtes: Subtes): keyof ExamConfig {
  return subtes.toLowerCase() as keyof ExamConfig;
}

export async function startAttempt(db: PrismaClient, userId: number, examId: number, now = Date.now()) {
  const check = await canStartAttempt(db, userId);
  if (!check.ok) throw new GatingError(check.reason!);

  const exam = await db.exam.findUnique({ where: { id: examId } });
  if (!exam || !exam.published) throw new AttemptStateError("Tryout tidak ditemukan");
  const config = JSON.parse(exam.config) as ExamConfig;

  return db.$transaction(async (tx) => {
    const drawn = await drawAttemptQuestions(tx, config);
    const up = await getActiveUserPackage(tx, userId);
    if (!up || !(await consumeQuota(tx, up.id))) throw new GatingError("quota_zero");

    const attempt = await tx.attempt.create({
      data: {
        userId,
        examId,
        startedAt: new Date(now),
        subtesState: JSON.stringify(
          SUBTES_ORDER.map((s) => ({ subtes: s, status: "LOCKED" }))
        ),
      },
    });
    await tx.attemptQuestion.createMany({
      data: drawn.map((d) => ({
        attemptId: attempt.id,
        questionId: d.questionId,
        order: d.order,
        subtes: d.subtes,
      })),
    });
    return attempt;
  });
}

export async function enterSubtes(db: AnyDb, attemptId: number, subtes: Subtes, now = Date.now()) {
  const attempt = await db.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt || attempt.status !== "IN_PROGRESS") throw new AttemptStateError("Attempt tidak aktif");
  const exam = await db.exam.findUnique({ where: { id: attempt.examId } });
  const config = JSON.parse(exam!.config) as ExamConfig;
  const state = parseState(attempt);
  const target = state.find((s) => s.subtes === subtes);
  if (!target) throw new SubtesOrderError(`Subtes tidak dikenal: ${subtes}`);
  if (target.status === "DONE") throw new SubtesOrderError(`${subtes} sudah selesai — tidak bisa kembali`);

  const idx = SUBTES_ORDER.indexOf(subtes);
  let changed = false;
  // subtes aktif lain: kalau deadline-nya sudah lewat -> auto-DONE; kalau belum -> tolak
  const active = state.find((s) => s.status === "ACTIVE");
  if (active) {
    const durationMs = config[cfgKey(active.subtes)].durationMin * 60_000;
    const deadline = (active.enteredAt ?? now) + durationMs;
    if (now < deadline) throw new SubtesOrderError(`${active.subtes} masih aktif — selesaikan dulu`);
    active.status = "DONE";
    active.exitedAt = deadline;
    changed = true;
  }
  // semua subtes sebelumnya harus DONE
  for (let i = 0; i < idx; i++) {
    const prev = state.find((s) => s.subtes === SUBTES_ORDER[i])!;
    if (prev.status !== "DONE") throw new SubtesOrderError(`Selesaikan ${SUBTES_ORDER[i]} lebih dulu`);
  }
  // jika deadline subtes yang di-enter sendiri sudah lewat (edge: dipanggil ulang), tolak
  if (target.status === "ACTIVE") {
    const durationMs = config[cfgKey(subtes)].durationMin * 60_000;
    if (now >= (target.enteredAt ?? now) + durationMs) throw new DeadlinePassedError(`Waktu ${subtes} habis`);
    if (!changed) return { attemptId, subtes };
  }

  target.status = "ACTIVE";
  target.enteredAt = now;
  target.deadline = now + config[cfgKey(subtes)].durationMin * 60_000;
  changed = true;

  await db.attempt.update({ where: { id: attemptId }, data: { subtesState: JSON.stringify(state) } });
  return { attemptId, subtes };
}

export async function getRunnerState(db: AnyDb, attemptId: number, now = Date.now()) {
  const attempt = await db.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt) throw new AttemptStateError("Attempt tidak ditemukan");
  const exam = await db.exam.findUnique({ where: { id: attempt.examId } });
  const config = JSON.parse(exam!.config) as ExamConfig;
  let state = parseState(attempt);

  // lazy timeout: deadline lewat -> DONE, berikutnya tetap LOCKED (menunggu enterSubtes)
  let changed = false;
  for (const s of state) {
    if (s.status === "ACTIVE" && s.deadline && now >= s.deadline) {
      s.status = "DONE";
      s.exitedAt = s.deadline;
      changed = true;
    }
  }
  if (changed) {
    await db.attempt.update({ where: { id: attemptId }, data: { subtesState: JSON.stringify(state) } });
  }

  const activeSubtes = state.find((s) => s.status === "ACTIVE")?.subtes ?? null;
  const finished = attempt.status === "FINISHED" || state.every((s) => s.status === "DONE");

  const questions = await db.attemptQuestion.findMany({
    where: { attemptId },
    orderBy: { order: "asc" },
    include: { question: { select: { contentMd: true, images: true, options: true, category: true } } },
  });

  return {
    attemptId,
    status: attempt.status,
    finished,
    activeSubtes,
    deadlineMs: state.find((s) => s.status === "ACTIVE")?.deadline ?? null,
    serverNow: now,
    subtesState: state.map((s) => ({ subtes: s.subtes, status: s.status })),
    questions: questions.map((q) => ({
      id: q.id,
      order: q.order,
      subtes: q.subtes as Subtes,
      contentMd: q.question.contentMd,
      images: JSON.parse(q.question.images) as string[],
      options: JSON.parse(q.question.options) as { key: string; text: string }[],
      finalChoice: q.finalChoice,
      changeCount: q.changeCount,
    })),
  };
}

export async function submitAnswer(
  db: AnyDb,
  attemptId: number,
  attemptQuestionId: number,
  choice: string | null,
  durationMs: number,
  now = Date.now(),
  changedFrom?: string
) {
  const attempt = await db.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt || attempt.status !== "IN_PROGRESS") throw new AttemptStateError("Attempt tidak aktif");
  const state = parseState(attempt);
  const aq = await db.attemptQuestion.findUnique({ where: { id: attemptQuestionId } });
  if (!aq || aq.attemptId !== attemptId) throw new AttemptStateError("Soal bukan milik attempt ini");
  const active = state.find((s) => s.status === "ACTIVE");
  if (!active || active.subtes !== aq.subtes) throw new AttemptStateError(`${aq.subtes} tidak sedang aktif`);

  const exam = await db.exam.findUnique({ where: { id: attempt.examId } });
  const config = JSON.parse(exam!.config) as ExamConfig;
  const deadline = (active.enteredAt ?? now) + config[cfgKey(aq.subtes)].durationMin * 60_000;
  if (now >= deadline) throw new DeadlinePassedError(`Waktu ${aq.subtes} sudah habis`);

  const elapsed = now - (active.enteredAt ?? now);
  const clamped = Math.max(0, Math.min(Math.round(durationMs), elapsed));

  const data: Prisma.AttemptQuestionUpdateInput = { finalChoice: choice ?? undefined };
  await db.attemptQuestion.update({ where: { id: attemptQuestionId }, data: { finalChoice: choice } });

  if (changedFrom !== undefined) {
    await db.attemptQuestion.update({ where: { id: attemptQuestionId }, data: { changeCount: { increment: 1 } } });
    await db.answerEvent.create({
      data: { attemptQuestionId, fromChoice: changedFrom, toChoice: choice, at: new Date(now) },
    });
  }

  // durationMs di-upsert secara kumulatif: simpan maksimum agar sederhana dan anti-palsu
  if (clamped > aq.durationMs) {
    await db.attemptQuestion.update({ where: { id: attemptQuestionId }, data: { durationMs: clamped } });
  }
  void data;
  return { ok: true };
}

export async function finishAttempt(db: AnyDb, attemptId: number, now = Date.now()): Promise<AttemptScore & { attemptId: number }> {
  const attempt = await db.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt) throw new AttemptStateError("Attempt tidak ditemukan");
  const exam = await db.exam.findUnique({ where: { id: attempt.examId } });
  const config = JSON.parse(exam!.config) as ExamConfig;
  let state = parseState(attempt);
  for (const s of state) {
    if (s.status === "ACTIVE") {
      const deadline = (s.enteredAt ?? now) + config[cfgKey(s.subtes)].durationMin * 60_000;
      s.status = "DONE";
      s.exitedAt = now >= deadline ? deadline : now;
    } else if (s.status === "LOCKED") {
      s.status = "DONE";
      s.exitedAt = now;
    }
  }

  const aqs = await db.attemptQuestion.findMany({
    where: { attemptId },
    include: { question: { select: { subtes: true, answerKey: true, optionScores: true } } },
    orderBy: { order: "asc" },
  });
  const items: ScoreableQuestion[] = aqs.map((a) => {
    const optScores = a.question.optionScores ? (JSON.parse(a.question.optionScores) as Record<string, number>) : null;
    return { subtes: a.question.subtes, answerKey: a.question.answerKey, optionScores: optScores };
  });
  const responses: Record<string, string | null> = {};
  aqs.forEach((a, i) => (responses[String(i)] = a.finalChoice));

  const score = scoreAttempt(items, responses, { passing: PASSING, weights: WEIGHTS });

  await db.attempt.update({
    where: { id: attemptId },
    data: {
      status: "FINISHED",
      finishedAt: new Date(now),
      subtesState: JSON.stringify(state),
      scoreTwk: score.raw.TWK,
      scoreTiu: score.raw.TIU,
      scoreTkp: score.raw.TKP,
      scoreFinal: score.final,
    },
  });
  return { ...score, attemptId };
}

import { PASSING, WEIGHTS } from "./config";

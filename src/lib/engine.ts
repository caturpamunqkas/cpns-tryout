import type { PrismaClient, Prisma } from "@prisma/client";
import type { ExamConfig, ExamMode, Subtes } from "./config";
import { SUBTES_ORDER, examMode } from "./config";
import { drawAttemptQuestions } from "./draw";
import { canStartAttempt, getActiveUserPackage, consumeQuota, abandonStaleAttempts } from "./gating";
import { scoreAttempt, type AttemptScore, type ScoreableQuestion } from "./scoring";

export class DeadlinePassedError extends Error {}
export class SubtesOrderError extends Error {}
export class AttemptStateError extends Error {}
export class AccessCodeError extends Error {}
export class ScheduleError extends Error {}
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

function cfgKey(subtes: Subtes): Lowercase<Subtes> {
  return subtes.toLowerCase() as Lowercase<Subtes>;
}

/** Mode efektif attempt: snapshot `attempt.mode` diutamakan, fallback ke config exam. */
function attemptMode(attempt: { mode?: string | null }, config: ExamConfig): ExamMode {
  if (attempt.mode === "resmi" || attempt.mode === "ketat" || attempt.mode === "casual") return attempt.mode;
  return examMode(config);
}

/** Total durasi SKD (menit) = jumlah durasi ketiga subtes — 100 menit pada mode resmi standar. */
function totalDurationMin(config: ExamConfig): number {
  return SUBTES_ORDER.reduce((sum, s) => sum + config[cfgKey(s)].durationMin, 0);
}

/** Deadline global attempt untuk mode resmi (sama untuk ketiga subtes). */
function globalDeadline(state: SubtesState[]): number | null {
  return state.find((s) => s.deadline)?.deadline ?? null;
}

export async function startAttempt(db: PrismaClient, userId: number, examId: number, now = Date.now(), accessCode?: string) {
  // Bersihkan attempt yatim (IN_PROGRESS > 2 jam) supaya kuota kembali sebelum gating.
  await abandonStaleAttempts(db, now);

  const check = await canStartAttempt(db, userId);
  if (!check.ok) throw new GatingError(check.reason!);

  const exam = await db.exam.findUnique({ where: { id: examId } });
  if (!exam || !exam.published) throw new AttemptStateError("Tryout tidak ditemukan");

  // Gate event tryout: jendela waktu + kode akses
  if (exam.opensAt && now < exam.opensAt.getTime()) throw new ScheduleError("Tryout belum dibuka");
  if (exam.closesAt && now > exam.closesAt.getTime()) throw new ScheduleError("Tryout sudah ditutup");
  if (exam.accessCode && exam.accessCode !== (accessCode ?? "").trim()) {
    throw new AccessCodeError("Kode akses salah");
  }

  const config = JSON.parse(exam.config) as ExamConfig;

  return db.$transaction(async (tx) => {
    const drawn = await drawAttemptQuestions(tx, config);
    const up = await getActiveUserPackage(tx, userId);
    if (!up || !(await consumeQuota(tx, up.id))) throw new GatingError("quota_zero");

    const mode = examMode(config);
    const deadline = now + totalDurationMin(config) * 60_000;
    const attempt = await tx.attempt.create({
      data: {
        userId,
        examId,
        startedAt: new Date(now),
        mode,
        subtesState: JSON.stringify(
          mode === "resmi"
            ? // Mode resmi: semua subtes terbuka sejak awal, satu deadline global (100 menit).
              SUBTES_ORDER.map((s) => ({ subtes: s, status: "ACTIVE", enteredAt: now, deadline }))
            : SUBTES_ORDER.map((s) => ({ subtes: s, status: "LOCKED" }))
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
  // Mode resmi: bebas berpindah subtes — enter hanya memastikan waktu belum habis.
  if (attemptMode(attempt, config) === "resmi") {
    const dl = globalDeadline(state);
    if (dl && now >= dl) throw new DeadlinePassedError("Waktu ujian habis");
    return { attemptId, subtes };
  }
  const target = state.find((s) => s.subtes === subtes);
  if (!target) throw new SubtesOrderError(`Subtes tidak dikenal: ${subtes}`);
  if (target.status === "DONE") throw new SubtesOrderError(`${subtes} sudah selesai — tidak bisa kembali`);

  const idx = SUBTES_ORDER.indexOf(subtes);
  // subtes pendahulu tidak boleh masih LOCKED (tidak bisa lompat)
  for (let i = 0; i < idx; i++) {
    const prev = state.find((s) => s.subtes === SUBTES_ORDER[i])!;
    if (prev.status === "LOCKED") throw new SubtesOrderError(`Selesaikan ${SUBTES_ORDER[i]} lebih dulu`);
  }
  // subtes aktif yang berada SEBELUM target -> selesai lebih awal (early finish)
  let changed = false;
  for (const s of state) {
    if (s.status === "ACTIVE" && SUBTES_ORDER.indexOf(s.subtes) < idx) {
      s.status = "DONE";
      s.exitedAt = now;
      changed = true;
    }
  }
  // jika target sudah ACTIVE (dipanggil ulang): idempoten, kecuali deadline lewat
  if (target.status === "ACTIVE") {
    if (now >= (target.deadline ?? now)) throw new DeadlinePassedError(`Waktu ${subtes} habis`);
    if (changed) await db.attempt.update({ where: { id: attemptId }, data: { subtesState: JSON.stringify(state) } });
    return { attemptId, subtes };
  }

  target.status = "ACTIVE";
  target.enteredAt = now;
  target.deadline = now + config[cfgKey(subtes)].durationMin * 60_000;
  changed = true;

  await db.attempt.update({ where: { id: attemptId }, data: { subtesState: JSON.stringify(state) } });
  return { attemptId, subtes };
}

export async function getRunnerState(db: AnyDb, attemptId: number, now = Date.now()) {
  let attempt = await db.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt) throw new AttemptStateError("Attempt tidak ditemukan");
  const exam = await db.exam.findUnique({ where: { id: attempt.examId } });
  const config = JSON.parse(exam!.config) as ExamConfig;
  const mode = attemptMode(attempt, config);
  let state = parseState(attempt);

  if (mode === "resmi") {
    // Mode resmi: satu deadline global; lewat waktu -> selesai otomatis.
    const dl = globalDeadline(state);
    if (attempt.status === "IN_PROGRESS" && dl && now >= dl) {
      await finishAttempt(db, attemptId, dl);
      attempt = (await db.attempt.findUnique({ where: { id: attemptId } }))!;
      state = parseState(attempt);
    }
  } else {
    // lazy timeout: deadline lewat -> DONE
    let changed = false;
    for (const s of state) {
      if (s.status === "ACTIVE" && s.deadline && now >= s.deadline) {
        s.status = "DONE";
        s.exitedAt = s.deadline;
        changed = true;
      }
    }

    // auto-enter subtes pertama saat attempt baru (semua LOCKED) — GET /state idempoten
    if (attempt.status === "IN_PROGRESS" && !state.some((s) => s.status === "ACTIVE")) {
      const firstLocked = state.find((s) => s.status === "LOCKED");
      if (firstLocked) {
        firstLocked.status = "ACTIVE";
        firstLocked.enteredAt = now;
        firstLocked.deadline = now + config[cfgKey(firstLocked.subtes)].durationMin * 60_000;
        changed = true;
      }
    }

    if (changed) {
      await db.attempt.update({ where: { id: attemptId }, data: { subtesState: JSON.stringify(state) } });
    }

    // auto-finish saat semua subtes DONE (mis. subtes terakhir habis waktu tanpa finish manual)
    if (attempt.status === "IN_PROGRESS" && state.every((s) => s.status === "DONE")) {
      await finishAttempt(db, attemptId, now);
      attempt = (await db.attempt.findUnique({ where: { id: attemptId } }))!;
    }
  }

  const isResmi = mode === "resmi";
  const activeSubtes = isResmi ? null : state.find((s) => s.status === "ACTIVE")?.subtes ?? null;
  const finished = attempt.status === "FINISHED";

  // Hanya soal dari subtes DONE+ACTIVE yang boleh terbaca; subtes LOCKED disembunyikan
  // agar peserta tidak membaca soal subtes berikutnya sebelum waktunya (kunci berurutan).
  // Mode resmi: seluruh 110 soal boleh dibaca & dinavigasi bebas.
  const visibleSubtes = new Set(
    isResmi ? SUBTES_ORDER : state.filter((s) => s.status !== "LOCKED").map((s) => s.subtes)
  );
  const questions = await db.attemptQuestion.findMany({
    where: { attemptId, subtes: { in: [...visibleSubtes] } },
    orderBy: { order: "asc" },
    include: { question: { select: { contentMd: true, images: true, figural: true, options: true, category: true } } },
  });

  return {
    attemptId,
    status: attempt.status,
    finished,
    mode,
    strictMode: Boolean(config.strictMode) || mode === "resmi",
    activeSubtes,
    deadlineMs: isResmi
      ? globalDeadline(state)
      : state.find((s) => s.status === "ACTIVE")?.deadline ?? null,
    serverNow: now,
    subtesState: state.map((s) => ({ subtes: s.subtes, status: s.status })),
    questions: questions.map((q) => ({
      id: q.id,
      order: q.order,
      subtes: q.subtes as Subtes,
      contentMd: q.question.contentMd,
      images: JSON.parse(q.question.images) as string[],
      figural: q.question.figural ?? undefined,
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
  now = Date.now()
) {
  const attempt = await db.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt || attempt.status !== "IN_PROGRESS") throw new AttemptStateError("Attempt tidak aktif");
  const state = parseState(attempt);
  const aq = await db.attemptQuestion.findUnique({ where: { id: attemptQuestionId } });
  if (!aq || aq.attemptId !== attemptId) throw new AttemptStateError("Soal bukan milik attempt ini");
  const exam = await db.exam.findUnique({ where: { id: attempt.examId } });
  const config = JSON.parse(exam!.config) as ExamConfig;
  const mode = attemptMode(attempt, config);

  let deadline: number;
  let elapsed: number;
  const active = state.find((s) => s.subtes === aq.subtes);
  if (mode === "resmi") {
    if (!active || active.status !== "ACTIVE") throw new AttemptStateError(`${aq.subtes} tidak sedang aktif`);
    deadline = globalDeadline(state) ?? now;
    if (now >= deadline) throw new DeadlinePassedError("Waktu ujian habis");
    elapsed = now - (active.enteredAt ?? now);
  } else {
    const activeNow = state.find((s) => s.status === "ACTIVE");
    if (!activeNow || activeNow.subtes !== aq.subtes) throw new AttemptStateError(`${aq.subtes} tidak sedang aktif`);
    deadline = (activeNow.enteredAt ?? now) + config[cfgKey(aq.subtes)].durationMin * 60_000;
    if (now >= deadline) throw new DeadlinePassedError(`Waktu ${aq.subtes} sudah habis`);
    elapsed = now - (activeNow.enteredAt ?? now);
  }

  const clamped = Math.max(0, Math.min(Math.round(durationMs), elapsed));

  // deteksi pergantian jawaban di server: bandingkan dengan finalChoice tersimpan (anti-palsu)
  const previous = aq.finalChoice;
  await db.attemptQuestion.update({ where: { id: attemptQuestionId }, data: { finalChoice: choice } });

  if (previous !== null && previous !== choice) {
    await db.attemptQuestion.update({ where: { id: attemptQuestionId }, data: { changeCount: { increment: 1 } } });
    await db.answerEvent.create({
      data: { attemptQuestionId, fromChoice: previous, toChoice: choice, at: new Date(now) },
    });
  }

  // durationMs di-upsert secara kumulatif: simpan maksimum agar sederhana dan anti-palsu
  if (clamped > aq.durationMs) {
    await db.attemptQuestion.update({ where: { id: attemptQuestionId }, data: { durationMs: clamped } });
  }
  return { ok: true };
}

export async function finishAttempt(db: AnyDb, attemptId: number, now = Date.now()): Promise<AttemptScore & { attemptId: number }> {
  const attempt = await db.attempt.findUnique({ where: { id: attemptId } });
  if (!attempt) throw new AttemptStateError("Attempt tidak ditemukan");
  const exam = await db.exam.findUnique({ where: { id: attempt.examId } });
  const config = JSON.parse(exam!.config) as ExamConfig;
  const state = parseState(attempt);
  const mode = attemptMode(attempt, config);
  const gdl = globalDeadline(state);
  for (const s of state) {
    if (s.status === "ACTIVE") {
      const deadline = mode === "resmi" && gdl ? gdl : (s.enteredAt ?? now) + config[cfgKey(s.subtes)].durationMin * 60_000;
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

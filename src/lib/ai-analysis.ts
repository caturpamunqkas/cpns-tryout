import type { PrismaClient, Prisma } from "@prisma/client";
import { SUBTES_MAX, type Subtes } from "./config";
import { callGemini, parseJsonContent } from "./ai/gemini";

export interface CategoryStat {
  category: string;
  subtes: string;
  attempts: number;
  accuracy: number;
  avgDurationMs: number;
  changeRate: number;
}

export interface TelemetrySummary {
  categories: CategoryStat[];
  overall: { totalAttempts: number; avgFinal: number };
}

/** Riwayat skor per attempt (kronologis) untuk analisis perkembangan. */
export interface AttemptHistoryEntry {
  attempt: number;
  date: string;
  /** Indeks 0–100 per subtes (untuk perbandingan antar tryout beda jumlah soal). */
  twk: number;
  tiu: number;
  tkp: number;
  /** Poin mentah resmi per subtes + nilai kumulatif (maks 550). */
  rawTwk: number;
  rawTiu: number;
  rawTkp: number;
  kumulatif: number;
  final: number;
  lulusTwk: boolean;
  lulusTiu: boolean;
  lulusTkp: boolean;
  lulusFinal: boolean;
}

export interface TelemetrySummary extends Record<string, unknown> {
  categories: CategoryStat[];
  overall: { totalAttempts: number; avgFinal: number };
  history: AttemptHistoryEntry[];
}

/** Ringkasan passing grade resmi (dikirim ke AI sebagai konteks penilaian). */
export const PASSING_GRADE = {
  TWK: 65,
  TIU: 80,
  TKP: 166,
  KUMULATIF_UMUM: 311,
  KUMULATIF_KHUSUS: 286,
  KUMULATIF_MAX: 550,
} as const;

/**
 * System prompt statis — TANPA data peserta. Aturan:
 * 1. Analisis berbasis perilaku & pola, bukan identitas.
 * 2. Jika history > 1 attempt, wajib analisis tren/perkembangan antar attempt.
 * 3. Dilarang meminta/menyebut data identitas; hanya boleh merujuk attempt #N.
 */
export const ANALYSIS_SYSTEM_PROMPT = `Kamu adalah analis hasil tryout CPNS (Seleksi Kompetensi Dasar: TWK, TIU, TKP). Tugasmu menganalisis POLA BELAJAR dan KINERJA peserta berdasarkan data agregat yang diberikan, lalu memberi rekomendasi yang spesifik dan bisa dieksekusi.

ATURAN KERAS:
1. Data yang kamu terima adalah AGREGAT ANONIM (attempt #1, #2, dst.). Jangan pernah menyebut, meminta, atau menebak identitas peserta (nama, email, ID, lokasi, sekolah). Merujuk peserta cukup dengan "peserta" atau "attempt #N".
2. JANGAN menampilkan kembali angka mentah data — ubah menjadi insight. Contoh: bukan "akurasi 0.45", tapi "kurang dari separuh soal Deret Angka terjawab benar".
3. Analisis durasi vs akurasi untuk membedakan: lambat karena tidak paham (durasi tinggi + akurasi rendah), cepat tapi gegabah (durasi rendah + akurasi rendah + sering ganti jawaban), dan mantap (akurasi tinggi).
4. WAJIB memakai konteks resmi SKD (KepmenPANRB 674/2026): nilai kumulatif maksimum 550 (TWK maks 150, TIU 175, TKP 225). Ambang batas formasi umum: TWK 65, TIU 80, TKP 166 — KETIGANYA wajib terpenuhi (setara kumulatif 311). Formasi khusus: cumlaude/diaspora kumulatif ≥ 311 & TIU ≥ 85; disabilitas/Papua kumulatif ≥ 286 & TIU ≥ 60. Jangan memakai skor berbobot 0–100 atau angka ambang lain.
5. Jika data berisi lebih dari satu attempt di "history", WAJIB menganalisis perkembangan: tren naik/turun/stagnan per subtes, jarak skor terakhir terhadap passing grade, dan apakah latihan sejauh ini efektif. Jika hanya satu attempt, fokus pada diagnosa awal.
6. Rekomendasi harus konkret: sebut kategori/subtes yang diprioritaskan, alasan dari data, dan bentuk latihan yang disarankan. Maksimal 5 poin, urut dari paling mendesak.
7. Bahasa Indonesia, gaya coach yang tegas tapi memotivasi, tanpa jargon teknis AI/ML.

FORMAT OUTPUT (JSON murni, tanpa teks lain):
{"overview": string, "categories": [{"name": string, "level": "kuat"|"sedang"|"lemah", "note": string}], "recommendations": [string], "trend": string}

"overview" = ringkasan umum (2-4 kalimat, sebut status kelulusan vs passing grade jika data memungkinkan). "note" per kategori = 1-2 kalimat insight perilaku. "trend" = analisis perkembangan antar attempt; jika hanya ada satu attempt, isi "Belum ada riwayat sebelumnya untuk dibandingkan."`;


export interface AnalysisResult {
  overview: string;
  categories: { name: string; level: "kuat" | "sedang" | "lemah"; note: string }[];
  recommendations: string[];
  trend?: string;
}

/** Agregasi telemetri per kategori + riwayat attempt dari semua attempt FINISHED. */
export async function buildTelemetrySummary(db: PrismaClient | Prisma.TransactionClient, userId: number): Promise<TelemetrySummary> {
  const attempts = await db.attempt.findMany({
    where: { userId, status: "FINISHED" },
    select: { id: true, scoreFinal: true, scoreTwk: true, scoreTiu: true, scoreTkp: true, finishedAt: true, startedAt: true },
    orderBy: { startedAt: "asc" },
  });
  const attemptIds = attempts.map((a) => a.id);

  const aqs = attemptIds.length > 0
    ? await db.attemptQuestion.findMany({
        where: { attemptId: { in: attemptIds } },
        include: { question: { select: { category: true, subtes: true, answerKey: true, optionScores: true } } },
      })
    : [];

  const byCat = new Map<string, { subtes: string; total: number; earned: number; durMs: number; changes: number; count: number }>();
  for (const aq of aqs) {
    const cat = aq.question.category;
    const key = `${cat}|${aq.question.subtes}`;
    const agg = byCat.get(key) ?? { subtes: aq.question.subtes, total: 0, earned: 0, durMs: 0, changes: 0, count: 0 };
    agg.total += 1;
    agg.count += 1;
    agg.durMs += aq.durationMs;
    agg.changes += aq.changeCount;
    // akurasi = skor/5 (TKP bertingkat 1-5, bukan biner)
    const earned = aq.question.subtes === "TKP"
      ? (JSON.parse(aq.question.optionScores ?? "{}")[aq.finalChoice ?? ""] ?? 0)
      : aq.finalChoice === aq.question.answerKey ? 5 : 0;
    agg.earned += earned;
    byCat.set(key, agg);
  }

  const categories: CategoryStat[] = [...byCat.entries()].map(([key, agg]) => ({
    category: key.split("|")[0],
    subtes: agg.subtes,
    attempts: attempts.length,
    accuracy: agg.total > 0 ? agg.earned / (agg.total * 5) : 0,
    avgDurationMs: agg.count > 0 ? Math.round(agg.durMs / agg.count) : 0,
    changeRate: agg.count > 0 ? agg.changes / agg.count : 0,
  }));
  categories.sort((a, b) => a.accuracy - b.accuracy);

  const norm = (raw: number | null, k: Subtes) =>
    raw == null ? 0 : Math.round((raw / SUBTES_MAX[k]) * 100);

  // Riwayat kronologis per attempt — poin mentah + kumulatif resmi + status ambang batas
  const history: AttemptHistoryEntry[] = attempts.map((a, i) => {
    const twk = norm(a.scoreTwk, "TWK");
    const tiu = norm(a.scoreTiu, "TIU");
    const tkp = norm(a.scoreTkp, "TKP");
    const rawTwk = a.scoreTwk ?? 0;
    const rawTiu = a.scoreTiu ?? 0;
    const rawTkp = a.scoreTkp ?? 0;
    const kumulatif = rawTwk + rawTiu + rawTkp;
    const date = (a.finishedAt ?? a.startedAt)?.toISOString().slice(0, 10) ?? "-";
    return {
      attempt: i + 1,
      date,
      twk, tiu, tkp,
      rawTwk, rawTiu, rawTkp,
      kumulatif,
      final: Math.round(a.scoreFinal ?? 0),
      lulusTwk: rawTwk >= PASSING_GRADE.TWK,
      lulusTiu: rawTiu >= PASSING_GRADE.TIU,
      lulusTkp: rawTkp >= PASSING_GRADE.TKP,
      lulusFinal:
        rawTwk >= PASSING_GRADE.TWK && rawTiu >= PASSING_GRADE.TIU && rawTkp >= PASSING_GRADE.TKP,
    };
  });

  const overall = {
    totalAttempts: attempts.length,
    avgFinal: attempts.length > 0 ? attempts.reduce((s, a) => s + (a.scoreFinal ?? 0), 0) / attempts.length : 0,
  };

  return { categories, overall, history };
}

/** Perkembangan skor per subtes antar attempt (normalized 0–100), kronologis. */
export async function buildProgressSeries(
  db: PrismaClient | Prisma.TransactionClient,
  userId: number
): Promise<{ attempt: number; label: string; twk: number; tiu: number; tkp: number }[]> {
  const attempts = await db.attempt.findMany({
    where: { userId, status: "FINISHED", scoreFinal: { not: null } },
    orderBy: { startedAt: "asc" },
    select: { startedAt: true, scoreTwk: true, scoreTiu: true, scoreTkp: true },
  });
  const norm = (raw: number | null, k: Subtes) =>
    raw == null ? 0 : Math.round((raw / SUBTES_MAX[k]) * 100);
  return attempts.map((a, i) => ({
    attempt: i + 1,
    label: `#${i + 1}`,
    twk: norm(a.scoreTwk, "TWK"),
    tiu: norm(a.scoreTiu, "TIU"),
    tkp: norm(a.scoreTkp, "TKP"),
  }));
}

/** Panggil Gemini (round-robin multi-key) dengan ringkasan telemetri; return JSON AnalysisResult.
 * System prompt statis (aturan, tanpa data) dikirim via systemInstruction terpisah;
 * data agregat anonim peserta hanya ada di user message. */
export async function requestAnalysis(
  summary: TelemetrySummary,
  cfg: { apiKeys: string[]; model: string; fetchImpl?: typeof fetch }
): Promise<AnalysisResult> {
  // User message: HANYA data agregat anonim — tanpa nama, email, atau ID peserta.
  const dataMessage = `Data tryout peserta (agregat anonim, attempt dinomori urut waktu):\n${JSON.stringify(summary)}`;

  const text = await callGemini({
    model: cfg.model,
    apiKeys: cfg.apiKeys,
    system: ANALYSIS_SYSTEM_PROMPT,
    prompt: dataMessage,
    fetchImpl: cfg.fetchImpl,
  });
  return parseJsonContent<AnalysisResult>(text);
}

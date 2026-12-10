import type { PrismaClient, Prisma } from "@prisma/client";
import { SUBTES_MAX, type Subtes } from "./config";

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

export interface AnalysisResult {
  overview: string;
  categories: { name: string; level: "kuat" | "sedang" | "lemah"; note: string }[];
  recommendations: string[];
}

/** Agregasi telemetri per kategori dari attempt FINISHED. */
export async function buildTelemetrySummary(db: PrismaClient | Prisma.TransactionClient, userId: number): Promise<TelemetrySummary> {
  const attempts = await db.attempt.findMany({
    where: { userId, status: "FINISHED" },
    select: { id: true, scoreFinal: true },
  });
  const attemptIds = attempts.map((a) => a.id);

  const aqs = await db.attemptQuestion.findMany({
    where: { attemptId: { in: attemptIds } },
    include: { question: { select: { category: true, subtes: true, answerKey: true, optionScores: true } } },
  });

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

  const overall = {
    totalAttempts: attempts.length,
    avgFinal: attempts.length > 0 ? attempts.reduce((s, a) => s + (a.scoreFinal ?? 0), 0) / attempts.length : 0,
  };

  return { categories, overall };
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

/** Panggil LLM OpenAI-compatible dengan ringkasan telemetri; return JSON AnalysisResult. */
export async function requestAnalysis(
  summary: TelemetrySummary,
  cfg: { baseUrl: string; apiKey: string; model: string; fetchImpl?: typeof fetch }
): Promise<AnalysisResult> {
  const fetchFn = cfg.fetchImpl ?? fetch;
  const prompt = `Kamu analis hasil tryout CPNS. Berdasarkan data telemetri peserta berikut, buat analisis perilaku (bedakan "lambat karena tidak paham" vs "cepat tapi salah" dari durasi vs akurasi). Data (JSON): ${JSON.stringify(summary)}. Jawab HANYA JSON dengan schema: {"overview": string, "categories": [{"name": string, "level": "kuat"|"sedang"|"lemah", "note": string}], "recommendations": [string]}. Bahasa Indonesia.`;

  const res = await fetchFn(`${cfg.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      model: cfg.model,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`AI API error ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content ?? "{}";
  return JSON.parse(content) as AnalysisResult;
}

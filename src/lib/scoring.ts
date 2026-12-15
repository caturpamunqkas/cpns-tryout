import { PASSING, SUBTES_MAX, WEIGHTS, type Subtes } from "./config";

export interface ScoreableQuestion {
  subtes: Subtes;
  answerKey?: string | null;
  optionScores?: Record<string, number> | null;
}

export interface AttemptScore {
  raw: Record<Subtes, number>;
  normalized: Record<Subtes, number>;
  /** Nilai kumulatif resmi SKD = jumlah poin mentah (maks 550). */
  cumulative: number;
  final: number;
  pass: Record<Subtes, boolean>;
  passedAll: boolean;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function scoreQuestion(q: ScoreableQuestion, response: string | null): number {
  if (q.subtes === "TKP") {
    if (!response || !q.optionScores) return 0;
    return q.optionScores[response] ?? 0;
  }
  return response !== null && response !== undefined && response === q.answerKey ? 5 : 0;
}

export function scoreAttempt(
  items: ScoreableQuestion[],
  responses: Record<string, string | null>,
  cfg: { passing: Record<Subtes, number>; weights: Record<Subtes, number> }
): AttemptScore {
  const raw: Record<Subtes, number> = { TWK: 0, TIU: 0, TKP: 0 };
  for (const [i, q] of items.entries()) {
    raw[q.subtes] += scoreQuestion(q, responses[String(i)] ?? null);
  }
  const normalized: Record<Subtes, number> = {
    TWK: round1((raw.TWK / SUBTES_MAX.TWK) * 100),
    TIU: round1((raw.TIU / SUBTES_MAX.TIU) * 100),
    TKP: round1((raw.TKP / SUBTES_MAX.TKP) * 100),
  };
  // final dihitung dari nilai ternormalisasi penuh (belum dibulatkan) agar bobot akurat
  const finalExact =
    (raw.TWK / SUBTES_MAX.TWK) * 100 * cfg.weights.TWK +
    (raw.TIU / SUBTES_MAX.TIU) * 100 * cfg.weights.TIU +
    (raw.TKP / SUBTES_MAX.TKP) * 100 * cfg.weights.TKP;
  const pass: Record<Subtes, boolean> = {
    TWK: raw.TWK >= cfg.passing.TWK,
    TIU: raw.TIU >= cfg.passing.TIU,
    TKP: raw.TKP >= cfg.passing.TKP,
  };
  return {
    raw,
    normalized,
    cumulative: raw.TWK + raw.TIU + raw.TKP,
    final: round1(finalExact),
    pass,
    passedAll: pass.TWK && pass.TIU && pass.TKP,
  };
}

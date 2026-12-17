export type Subtes = "TWK" | "TIU" | "TKP";

/** Poin mentah maksimum per subtes (dipakai normalisasi skor). */
export const SUBTES_MAX: Record<Subtes, number> = { TWK: 150, TIU: 175, TKP: 225 };

/** Bobot indeks internal 0–100 (bukan aturan resmi) — hanya untuk tren/perbandingan antar tryout. */
export const WEIGHTS: Record<Subtes, number> = { TWK: 0.3, TIU: 0.4, TKP: 0.3 };

/** Passing grade poin mentah per subtes (KepmenPANRB). */
export const PASSING: Record<Subtes, number> = { TWK: 65, TIU: 80, TKP: 166 };

/**
 * Ketentuan resmi SKD (KepmenPANRB 674/2026, Lampiran I–II):
 * - 110 soal (TWK 30, TIU 35, TKP 45), durasi 100 menit satu blok CAT.
 * - Nilai kumulatif maksimum 550 (150/175/225) — bukan skor berbobot 0–100.
 * - Ambang batas umum: TWK 65, TIU 80, TKP 166 (ketiganya wajib terpenuhi).
 * - Khusus cumlaude/diaspora: kumulatif ≥ 311 & TIU ≥ 85.
 * - Khusus disabilitas & Papua: kumulatif ≥ 286 & TIU ≥ 60.
 */
export const SKD_RULES = {
  TOTAL_QUESTIONS: 110,
  DURATION_MIN: 100,
  DURATION_MIN_DISABILITAS_NETRA: 130,
  KUMULATIF_MAX: 550,
  KUMULATIF_UMUM: 311,
  KUMULATIF_KHUSUS_DISABILITAS: 286,
  TIU_KHUSUS_CUMLAUDE: 85,
  TIU_KHUSUS_DISABILITAS: 60,
} as const;

export interface SubtesConfig {
  count: number;
  durationMin: number;
}

export type ExamMode = "casual" | "ketat" | "resmi";

export interface ExamConfig {
  twk: SubtesConfig;
  tiu: SubtesConfig;
  tkp: SubtesConfig;
  strictMode?: boolean;
  /** Mode tryout: kasual (bebas), ketat (pengawasan fokus), resmi (SKD 674/2026). */
  mode?: ExamMode;
  /** Persentase soal HOTS yang disisipkan per subtes (0–100). Kosong/0 = tanpa HOTS. */
  hotsPercent?: number;
}

/** Jumlah soal HOTS untuk `count` soal pada persentase tertentu (dibulatkan). */
export function hotsCount(count: number, percent?: number): number {
  const p = Math.min(100, Math.max(0, Number(percent) || 0));
  const n = Math.round((count * p) / 100);
  return Math.max(0, Math.min(count, n));
}

/** Mode efektif: utamakan `mode`, fallback ke `strictMode` lama. */
export function examMode(cfg: Pick<ExamConfig, "mode" | "strictMode">): ExamMode {
  if (cfg.mode === "resmi" || cfg.mode === "ketat" || cfg.mode === "casual") return cfg.mode;
  return cfg.strictMode ? "ketat" : "casual";
}

export const DEFAULT_EXAM_CONFIG: ExamConfig = {
  // Alokasi internal per subtes; total 100 menit = durasi resmi SKD (KepmenPANRB 674/2026).
  twk: { count: 30, durationMin: 30 },
  tiu: { count: 35, durationMin: 35 },
  tkp: { count: 45, durationMin: 35 },
};

export type Feature = "answer_key" | "written_discussion" | "score_graph" | "ai_analysis";

export const PACKAGE_FEATURES: Record<string, Feature[]> = {
  lite: ["answer_key"],
  basic: ["answer_key", "written_discussion", "score_graph"],
  pro: ["answer_key", "written_discussion", "score_graph", "ai_analysis"],
};

export const PACKAGE_QUOTA: Record<string, number> = { lite: 10, basic: 20, pro: 50 };

export const SUBTES_ORDER: Subtes[] = ["TWK", "TIU", "TKP"];

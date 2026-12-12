export type Subtes = "TWK" | "TIU" | "TKP";

/** Poin mentah maksimum per subtes (dipakai normalisasi skor). */
export const SUBTES_MAX: Record<Subtes, number> = { TWK: 150, TIU: 175, TKP: 225 };

/** Bobot skor akhir sesuai model SKD resmi. */
export const WEIGHTS: Record<Subtes, number> = { TWK: 0.3, TIU: 0.4, TKP: 0.3 };

/** Passing grade poin mentah per subtes (KepmenPANRB). */
export const PASSING: Record<Subtes, number> = { TWK: 65, TIU: 80, TKP: 166 };

export interface SubtesConfig {
  count: number;
  durationMin: number;
}

export interface ExamConfig {
  twk: SubtesConfig;
  tiu: SubtesConfig;
  tkp: SubtesConfig;
  strictMode?: boolean;
}

export const DEFAULT_EXAM_CONFIG: ExamConfig = {
  twk: { count: 30, durationMin: 30 },
  tiu: { count: 35, durationMin: 40 },
  tkp: { count: 45, durationMin: 40 },
};

export type Feature = "answer_key" | "written_discussion" | "score_graph" | "ai_analysis";

export const PACKAGE_FEATURES: Record<string, Feature[]> = {
  lite: ["answer_key"],
  basic: ["answer_key", "written_discussion", "score_graph"],
  pro: ["answer_key", "written_discussion", "score_graph", "ai_analysis"],
};

export const PACKAGE_QUOTA: Record<string, number> = { lite: 10, basic: 20, pro: 50 };

export const SUBTES_ORDER: Subtes[] = ["TWK", "TIU", "TKP"];

import type { Feature } from "@/lib/config";

export const FEATURE_KEYS: Feature[] = ["answer_key", "written_discussion", "score_graph", "ai_analysis"];

export function slugifyCode(v: string): string {
  return v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

export function cleanStringArray(v: unknown, max = 12): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => (typeof x === "string" ? x.trim() : ""))
    .filter(Boolean)
    .slice(0, max);
}

export function cleanFeatures(v: unknown): Feature[] {
  if (!Array.isArray(v)) return [];
  return FEATURE_KEYS.filter((f) => v.includes(f));
}

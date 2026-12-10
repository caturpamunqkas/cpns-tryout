import { prisma } from "@/lib/db";
import { json, err } from "@/lib/api";
import { getSessionFromRequest } from "@/lib/auth";
import { canUseFeature } from "@/lib/gating";
import { buildTelemetrySummary, requestAnalysis, type AnalysisResult } from "@/lib/ai-analysis";

const CACHE = new Map<number, { at: number; result: AnalysisResult }>();
const TTL = 30 * 60 * 1000; // 30 menit

export async function GET(req: Request) {
  const s = await getSessionFromRequest(req);
  if (!s) return err("Harus login", 401);
  if (!(await canUseFeature(prisma, s.uid, "ai_analysis"))) {
    return err("Fitur AI Analysis tersedia di paket Pro", 403);
  }
  const cached = CACHE.get(s.uid);
  if (cached && Date.now() - cached.at < TTL) return json(cached.result);

  const summary = await buildTelemetrySummary(prisma, s.uid);
  if (summary.overall.totalAttempts === 0) {
    return json({ overview: "Belum ada tryout selesai untuk dianalisis.", categories: [], recommendations: [] });
  }
  const result = await requestAnalysis(summary, {
    baseUrl: process.env.AI_BASE_URL ?? "",
    apiKey: process.env.AI_API_KEY ?? "",
    model: process.env.AI_MODEL ?? "gpt-4o-mini",
  });
  CACHE.set(s.uid, { at: Date.now(), result });
  return json(result);
}

export async function POST(req: Request) {
  const s = await getSessionFromRequest(req);
  if (!s) return err("Harus login", 401);
  if (!(await canUseFeature(prisma, s.uid, "ai_analysis"))) return err("Fitur Pro", 403);
  CACHE.delete(s.uid);
  return GET(req);
}

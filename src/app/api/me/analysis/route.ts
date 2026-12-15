import { prisma } from "@/lib/db";
import { json, err } from "@/lib/api";
import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { canUseFeature } from "@/lib/gating";
import { buildTelemetrySummary, requestAnalysis, type AnalysisResult } from "@/lib/ai-analysis";
import { loadGeminiConfig } from "@/lib/ai/gemini";
import { rateLimit } from "@/lib/rate-limit";

const CACHE = new Map<number, { at: number; result: AnalysisResult }>();
const TTL = 30 * 60 * 1000; // 30 menit

/** ADMIN selalu boleh (untuk verifikasi integrasi AI); peserta butuh fitur ai_analysis. */
async function canAnalyze(uid: number, role: string): Promise<boolean> {
  if (role === "ADMIN") return true;
  return canUseFeature(prisma, uid, "ai_analysis");
}

export async function GET(req: Request) {
  const s = await getSessionFromRequest(req);
  if (!s) return err("Harus login", 401);
  if (!(await canAnalyze(s.uid, s.role))) {
    return err("Fitur AI Analysis tersedia di paket Pro", 403);
  }
  const cached = CACHE.get(s.uid);
  if (cached && Date.now() - cached.at < TTL) return json(cached.result);

  const summary = await buildTelemetrySummary(prisma, s.uid);
  if (summary.overall.totalAttempts === 0) {
    return json({
      overview: "Belum ada tryout selesai untuk dianalisis. Selesaikan minimal satu tryout agar AI bisa membaca pola belajarmu.",
      categories: [],
      recommendations: [],
      trend: "Belum ada riwayat sebelumnya untuk dibandingkan.",
    });
  }

  try {
    const cfg = await loadGeminiConfig();
    const result = await requestAnalysis(summary, cfg);
    CACHE.set(s.uid, { at: Date.now(), result });
    return json(result);
  } catch (e) {
    return err(`Gagal menghubungi AI: ${(e as Error).message}`, 502);
  }
}

export async function POST(req: Request) {
  const s = await getSessionFromRequest(req);
  if (!s) return err("Harus login", 401);
  if (!(await canAnalyze(s.uid, s.role))) return err("Fitur AI Analysis tersedia di paket Pro", 403);

  // Batas regenerasi: 3× per 10 menit per user — mencegah spam ke API Gemini.
  const limit = rateLimit(`analysis:regen:${s.uid}`, 3, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Batas regenerasi tercapai (3× per 10 menit). Coba lagi dalam ${limit.retryAfterSec} detik.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  CACHE.delete(s.uid);
  return GET(req);
}

import { prisma } from "@/lib/db";
import { json, err } from "@/lib/api";
import { getSessionFromRequest } from "@/lib/auth";
import { canUseFeature } from "@/lib/gating";
import { buildTelemetrySummary } from "@/lib/ai-analysis";

/** Akurasi per kategori — feed grafik (Basic/Pro: score_graph). Beda dari AI analysis (Pro). */
export async function GET(req: Request) {
  const s = await getSessionFromRequest(req);
  if (!s) return err("Harus login", 401);
  if (!(await canUseFeature(prisma, s.uid, "score_graph"))) {
    return err("Fitur Grafik Skor tersedia di paket Basic/Pro", 403);
  }
  const summary = await buildTelemetrySummary(prisma, s.uid);
  return json(summary);
}

import { prisma } from "@/lib/db";
import { json, err } from "@/lib/api";
import { getSessionFromRequest } from "@/lib/auth";
import { canUseFeature } from "@/lib/gating";
import { buildTelemetrySummary, buildProgressSeries } from "@/lib/ai-analysis";

/** Telemetri + perkembangan — feed grafik (Basic/Pro: score_graph). */
export async function GET(req: Request) {
  const s = await getSessionFromRequest(req);
  if (!s) return err("Harus login", 401);
  if (s.role !== "ADMIN" && !(await canUseFeature(prisma, s.uid, "score_graph"))) {
    return err("Fitur Grafik Skor tersedia di paket Basic/Pro", 403);
  }
  const summary = await buildTelemetrySummary(prisma, s.uid);
  const progress = await buildProgressSeries(prisma, s.uid);
  return json({ ...summary, progress });
}

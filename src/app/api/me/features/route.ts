import { prisma } from "@/lib/db";
import { json, err } from "@/lib/api";
import { getSessionFromRequest } from "@/lib/auth";
import { getActiveUserPackage, canUseFeature } from "@/lib/gating";

export async function GET(req: Request) {
  const s = await getSessionFromRequest(req);
  if (!s) return err("Harus login", 401);
  const up = await getActiveUserPackage(prisma, s.uid);

  // ADMIN melihat semua fitur (untuk verifikasi/QA), peserta mengikuti paket.
  if (s.role === "ADMIN") {
    return json({
      features: { answer_key: true, written_discussion: true, score_graph: true, ai_analysis: true },
      quotaRemaining: up?.quotaRemaining ?? 0,
    });
  }

  const features = {
    answer_key: await canUseFeature(prisma, s.uid, "answer_key"),
    written_discussion: await canUseFeature(prisma, s.uid, "written_discussion"),
    score_graph: await canUseFeature(prisma, s.uid, "score_graph"),
    ai_analysis: await canUseFeature(prisma, s.uid, "ai_analysis"),
  };
  return json({ features, quotaRemaining: up?.quotaRemaining ?? 0 });
}

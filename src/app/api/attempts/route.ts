import { prisma } from "@/lib/db";
import { json, err, mapEngineError, withAuth } from "@/lib/api";
import { startAttempt } from "@/lib/engine";
import { getActiveUserPackage } from "@/lib/gating";

export const POST = withAuth("PESERTA", async (req, { session }) => {
  const body = await req.json().catch(() => null);
  const examId = Number(body?.examId);
  if (!Number.isInteger(examId) || examId <= 0) return err("examId tidak valid", 400);
  try {
    const attempt = await startAttempt(prisma, session.uid, examId, Date.now(), body?.accessCode);
    return json({ attemptId: attempt.id }, 201);
  } catch (e) {
    const m = mapEngineError(e);
    return err(m.message, m.status);
  }
});

export async function GET(req: Request) {
  const { getSessionFromRequest } = await import("@/lib/auth");
  const s = await getSessionFromRequest(req);
  if (!s) return err("Harus login", 401);
  const attempts = await prisma.attempt.findMany({
    where: { userId: s.uid },
    orderBy: { startedAt: "desc" },
    select: {
      id: true,
      examId: true,
      status: true,
      startedAt: true,
      finishedAt: true,
      scoreTwk: true,
      scoreTiu: true,
      scoreTkp: true,
      scoreFinal: true,
      exam: { select: { title: true } },
    },
  });
  const up = await getActiveUserPackage(prisma, s.uid);
  return json({ attempts, quotaRemaining: up?.quotaRemaining ?? 0 });
}

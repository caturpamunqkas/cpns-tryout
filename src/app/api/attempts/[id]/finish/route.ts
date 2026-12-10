import { prisma } from "@/lib/db";
import { json, err, mapEngineError, withAuth } from "@/lib/api";
import { finishAttempt } from "@/lib/engine";

export const POST = withAuth("PESERTA", async (_req, { session, params }) => {
  const attemptId = Number(params.id);
  if (!Number.isInteger(attemptId)) return err("id tidak valid", 400);
  const a = await prisma.attempt.findUnique({ where: { id: attemptId }, select: { userId: true } });
  if (!a || a.userId !== session.uid) return err("Attempt tidak ditemukan", 404);
  try {
    const score = await finishAttempt(prisma, attemptId, Date.now());
    return json(score);
  } catch (e) {
    const m = mapEngineError(e);
    return err(m.message, m.status);
  }
});

import { prisma } from "@/lib/db";
import { json, err, mapEngineError, withAuth } from "@/lib/api";
import { submitAnswer } from "@/lib/engine";

export const POST = withAuth("PESERTA", async (req, { session, params }) => {
  const attemptId = Number(params.id);
  const body = await req.json().catch(() => null);
  const attemptQuestionId = Number(body?.attemptQuestionId);
  const choice = typeof body?.choice === "string" ? body.choice : body?.choice === null ? null : undefined;
  const durationMs = Number(body?.durationMs);
  const changedFrom = typeof body?.changedFrom === "string" ? body.changedFrom : undefined;
  if (!Number.isInteger(attemptId) || !Number.isInteger(attemptQuestionId)) return err("id tidak valid", 400);
  if (choice === undefined || !Number.isFinite(durationMs)) return err("payload tidak valid", 400);

  const a = await prisma.attempt.findUnique({ where: { id: attemptId }, select: { userId: true } });
  if (!a || a.userId !== session.uid) return err("Attempt tidak ditemukan", 404);
  try {
    await submitAnswer(prisma, attemptId, attemptQuestionId, choice, durationMs, Date.now(), changedFrom);
    return json({ ok: true });
  } catch (e) {
    const m = mapEngineError(e);
    return err(m.message, m.status);
  }
});

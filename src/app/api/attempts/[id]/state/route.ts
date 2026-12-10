import { prisma } from "@/lib/db";
import { json, err, mapEngineError, withAuth } from "@/lib/api";
import { getRunnerState, enterSubtes, submitAnswer, finishAttempt } from "@/lib/engine";
import { getSessionFromRequest } from "@/lib/auth";

async function ownAttempt(sessionUid: number, attemptId: number): Promise<boolean> {
  const a = await prisma.attempt.findUnique({ where: { id: attemptId }, select: { userId: true } });
  return !!a && a.userId === sessionUid;
}

export const GET = withAuth("PESERTA", async (_req, { session, params }) => {
  const attemptId = Number(params.id);
  if (!Number.isInteger(attemptId)) return err("id tidak valid", 400);
  if (!(await ownAttempt(session.uid, attemptId))) return err("Attempt tidak ditemukan", 404);
  try {
    const state = await getRunnerState(prisma, attemptId, Date.now());
    return json(state);
  } catch (e) {
    const m = mapEngineError(e);
    return err(m.message, m.status);
  }
});

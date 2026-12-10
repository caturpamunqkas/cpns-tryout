import { prisma } from "@/lib/db";
import { json, err, mapEngineError, withAuth } from "@/lib/api";
import { enterSubtes } from "@/lib/engine";

export const POST = withAuth("PESERTA", async (req, { session, params }) => {
  const attemptId = Number(params.id);
  const body = await req.json().catch(() => null);
  const subtes = body?.subtes;
  if (!Number.isInteger(attemptId)) return err("id tidak valid", 400);
  if (!["TWK", "TIU", "TKP"].includes(subtes)) return err("subtes tidak valid", 400);
  const a = await prisma.attempt.findUnique({ where: { id: attemptId }, select: { userId: true } });
  if (!a || a.userId !== session.uid) return err("Attempt tidak ditemukan", 404);
  try {
    const r = await enterSubtes(prisma, attemptId, subtes, Date.now());
    return json(r);
  } catch (e) {
    const m = mapEngineError(e);
    return err(m.message, m.status);
  }
});

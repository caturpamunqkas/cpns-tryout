import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { PASSING, examMode, type ExamConfig } from "@/lib/config";
import { buildLeaderboard } from "@/lib/leaderboard";

/** GET — papan peringkat tryout (top 20 + posisi viewer). Wajib login. */
export const GET = withAuth("PESERTA", async (_req, { session, params }) => {
  const examId = Number(params.id);
  if (!Number.isInteger(examId)) return err("id tidak valid", 400);

  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam || !exam.published) return err("Tryout tidak ditemukan", 404);

  const cfg = JSON.parse(exam.config) as ExamConfig;
  const attempts = await prisma.attempt.findMany({
    where: { examId, status: "FINISHED", mode: examMode(cfg) },
    select: {
      userId: true,
      scoreTwk: true,
      scoreTiu: true,
      scoreTkp: true,
      startedAt: true,
      finishedAt: true,
      user: { select: { name: true } },
    },
  });

  const lite = attempts.map((a) => ({
    userId: a.userId,
    name: a.user.name,
    scoreTwk: a.scoreTwk,
    scoreTiu: a.scoreTiu,
    scoreTkp: a.scoreTkp,
    finishedAt: a.finishedAt,
    durationMs: a.finishedAt ? Math.max(0, a.finishedAt.getTime() - a.startedAt.getTime()) : 0,
  }));

  return json(buildLeaderboard(lite, session.uid, PASSING));
});

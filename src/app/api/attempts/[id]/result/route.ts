import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { canUseFeature } from "@/lib/gating";
import { PASSING, WEIGHTS, SUBTES_MAX } from "@/lib/config";

export const GET = withAuth("PESERTA", async (_req, { session, params }) => {
  const attemptId = Number(params.id);
  if (!Number.isInteger(attemptId)) return err("id tidak valid", 400);

  const attempt = await prisma.attempt.findUnique({
    where: { id: attemptId },
    include: { exam: { select: { title: true } } },
  });
  if (!attempt || attempt.userId !== session.uid) return err("Attempt tidak ditemukan", 404);
  if (attempt.status !== "FINISHED") return err("Tryout belum selesai", 409);

  const [showKey, showDiscussion] = await Promise.all([
    canUseFeature(prisma, session.uid, "answer_key"),
    canUseFeature(prisma, session.uid, "written_discussion"),
  ]);

  const aqs = await prisma.attemptQuestion.findMany({
    where: { attemptId },
    orderBy: { order: "asc" },
    include: { question: { select: { contentMd: true, images: true, figural: true, options: true, category: true, subtes: true, answerKey: true, optionScores: true, discussionMd: true } } },
  });

  const perQuestion = aqs.map((aq) => {
    const q = aq.question;
    const opts = JSON.parse(q.options) as { key: string; text: string }[];
    const maxScore = 5;
    const earnedScore = q.subtes === "TKP"
      ? (JSON.parse(q.optionScores ?? "{}")[aq.finalChoice ?? ""] ?? 0)
      : aq.finalChoice === q.answerKey ? 5 : 0;
    return {
      order: aq.order,
      subtes: q.subtes,
      category: q.category,
      contentMd: q.contentMd,
      images: JSON.parse(q.images) as string[],
      figural: q.figural ?? undefined,
      options: opts,
      yourChoice: aq.finalChoice,
      earnedScore,
      maxScore,
      correct: earnedScore === maxScore,
      durationMs: aq.durationMs,
      changeCount: aq.changeCount,
      answerKey: showKey ? q.answerKey : undefined,
      discussionMd: showDiscussion ? q.discussionMd : undefined,
    };
  });

  const passMap = {
    TWK: (attempt.scoreTwk ?? 0) >= PASSING.TWK,
    TIU: (attempt.scoreTiu ?? 0) >= PASSING.TIU,
    TKP: (attempt.scoreTkp ?? 0) >= PASSING.TKP,
  };

  const scores = {
    raw: { TWK: attempt.scoreTwk, TIU: attempt.scoreTiu, TKP: attempt.scoreTkp },
    // Nilai kumulatif resmi SKD: jumlah poin mentah, maksimum 550.
    cumulative: (attempt.scoreTwk ?? 0) + (attempt.scoreTiu ?? 0) + (attempt.scoreTkp ?? 0),
    final: attempt.scoreFinal,
    passing: PASSING,
    max: SUBTES_MAX,
    weights: WEIGHTS,
    pass: passMap,
    passedAll: passMap.TWK && passMap.TIU && passMap.TKP,
  };

  return json({
    attemptId,
    examId: attempt.examId,
    examTitle: attempt.exam.title,
    startedAt: attempt.startedAt,
    finishedAt: attempt.finishedAt,
    scores,
    perQuestion,
    features: { answerKey: showKey, discussion: showDiscussion },
  });
});

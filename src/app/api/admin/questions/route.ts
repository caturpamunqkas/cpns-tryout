import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";

export const GET = withAuth("ADMIN", async (req) => {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const perPage = 50;
  const total = await prisma.question.count();
  const questions = await prisma.question.findMany({
    orderBy: { id: "desc" },
    skip: (page - 1) * perPage,
    take: perPage,
    select: {
      id: true,
      subtes: true,
      category: true,
      subcategory: true,
      contentMd: true,
      images: true,
      options: true,
      answerKey: true,
      optionScores: true,
      discussionMd: true,
      active: true,
    },
  });
  return json({
    total,
    page,
    perPage,
    questions: questions.map((q) => ({
      ...q,
      images: JSON.parse(q.images) as string[],
      options: JSON.parse(q.options) as { key: string; text: string }[],
      optionScores: q.optionScores ? (JSON.parse(q.optionScores) as Record<string, number>) : null,
    })),
  });
});

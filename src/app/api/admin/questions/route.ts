import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { json, withAuth } from "@/lib/api";
import type { Subtes } from "@/lib/config";

const SUBTES_SET = new Set<string>(["TWK", "TIU", "TKP"]);

export const GET = withAuth("ADMIN", async (req) => {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const perPage = 50;

  const subtesParam = (url.searchParams.get("subtes") ?? "ALL").toUpperCase();
  const statusParam = (url.searchParams.get("status") ?? "ALL").toUpperCase();
  const q = (url.searchParams.get("q") ?? "").trim();

  const where: Prisma.QuestionWhereInput = {};
  if (SUBTES_SET.has(subtesParam)) {
    where.subtes = subtesParam as Subtes;
  }
  if (statusParam === "ACTIVE") {
    where.active = true;
  } else if (statusParam === "INACTIVE") {
    where.active = false;
  }
  if (url.searchParams.get("hots") === "1") {
    where.hots = true;
  }
  if (q) {
    const cleanId = Number(q.replace(/^#/, ""));
    const orFilters: Prisma.QuestionWhereInput[] = [
      { contentMd: { contains: q } },
      { category: { contains: q } },
      { subcategory: { contains: q } },
    ];
    if (Number.isInteger(cleanId) && cleanId > 0) {
      orFilters.push({ id: cleanId });
    }
    where.OR = orFilters;
  }

  const [total, questions, subtesCounts, activeCount, inactiveCount, hotsCountActive] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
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
        figural: true,
        options: true,
        answerKey: true,
        optionScores: true,
        discussionMd: true,
        hots: true,
        active: true,
      },
    }),
    prisma.question.groupBy({
      by: ["subtes"],
      _count: { _all: true },
    }),
    prisma.question.count({ where: { active: true } }),
    prisma.question.count({ where: { active: false } }),
    prisma.question.count({ where: { hots: true, active: true } }),
  ]);

  const counts = {
    ALL: activeCount + inactiveCount,
    TWK: 0,
    TIU: 0,
    TKP: 0,
    ACTIVE: activeCount,
    INACTIVE: inactiveCount,
    HOTS: hotsCountActive,
  };
  for (const row of subtesCounts) {
    if (row.subtes === "TWK") counts.TWK = row._count._all;
    else if (row.subtes === "TIU") counts.TIU = row._count._all;
    else if (row.subtes === "TKP") counts.TKP = row._count._all;
  }

  return json({
    total,
    page,
    perPage,
    counts,
    questions: questions.map((item) => ({
      ...item,
      images: JSON.parse(item.images) as string[],
      options: JSON.parse(item.options) as { key: string; text: string; image?: string }[],
      optionScores: item.optionScores ? (JSON.parse(item.optionScores) as Record<string, number>) : null,
    })),
  });
});

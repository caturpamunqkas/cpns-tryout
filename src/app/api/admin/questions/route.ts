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
    select: { id: true, subtes: true, category: true, contentMd: true, active: true },
  });
  return json({ total, page, perPage, questions });
});

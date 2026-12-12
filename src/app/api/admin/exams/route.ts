import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { DEFAULT_EXAM_CONFIG } from "@/lib/config";

export const GET = withAuth("ADMIN", async (req) => {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const perPage = 10;

  const statusParam = (url.searchParams.get("status") ?? "ALL").toUpperCase();
  const q = (url.searchParams.get("q") ?? "").trim();

  const where: Prisma.ExamWhereInput = {};
  if (statusParam === "PUBLISHED") where.published = true;
  else if (statusParam === "DRAFT") where.published = false;
  if (q) {
    where.OR = [{ title: { contains: q } }, { slug: { contains: q } }];
  }

  const [total, exams, publishedCount, draftCount] = await Promise.all([
    prisma.exam.count({ where }),
    prisma.exam.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      include: { _count: { select: { attempts: true } } },
    }),
    prisma.exam.count({ where: { published: true } }),
    prisma.exam.count({ where: { published: false } }),
  ]);

  return json({
    total,
    page,
    perPage,
    counts: {
      ALL: publishedCount + draftCount,
      PUBLISHED: publishedCount,
      DRAFT: draftCount,
    },
    exams: exams.map((e) => {
      const cfg = JSON.parse(e.config);
      return {
        ...e,
        config: cfg,
        strictMode: Boolean(cfg?.strictMode),
        attempts: e._count.attempts,
      };
    }),
  });
});

export const POST = withAuth("ADMIN", async (req) => {
  const body = await req.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  if (!title || !slug) return err("title dan slug wajib", 400);
  const baseConfig = body?.config && typeof body.config === "object" ? body.config : DEFAULT_EXAM_CONFIG;
  const config = {
    ...baseConfig,
    strictMode: typeof body?.strictMode === "boolean" ? body.strictMode : Boolean(baseConfig.strictMode),
  };
  const exists = await prisma.exam.findUnique({ where: { slug } });
  if (exists) return err("slug sudah dipakai", 409);
  const exam = await prisma.exam.create({
    data: {
      title,
      slug,
      description: body?.description ?? "",
      config: JSON.stringify(config),
      published: false,
      opensAt: body?.opensAt ? new Date(body.opensAt as string) : null,
      closesAt: body?.closesAt ? new Date(body.closesAt as string) : null,
      accessCode: (body?.accessCode as string)?.trim() || null,
    },
  });
  return json({ id: exam.id }, 201);
});

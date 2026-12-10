import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { DEFAULT_EXAM_CONFIG } from "@/lib/config";

export const GET = withAuth("ADMIN", async (req) => {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const perPage = 10;
  const total = await prisma.exam.count();
  const exams = await prisma.exam.findMany({
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * perPage,
    take: perPage,
    include: { _count: { select: { attempts: true } } },
  });
  return json({
    total,
    page,
    perPage,
    exams: exams.map((e) => ({ ...e, config: JSON.parse(e.config), attempts: e._count.attempts })),
  });
});

export const POST = withAuth("ADMIN", async (req) => {
  const body = await req.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  if (!title || !slug) return err("title dan slug wajib", 400);
  const config = body?.config ?? DEFAULT_EXAM_CONFIG;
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

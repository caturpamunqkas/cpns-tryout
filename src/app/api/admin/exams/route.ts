import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { DEFAULT_EXAM_CONFIG, examMode, hotsCount, type ExamMode } from "@/lib/config";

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
  const rawSlug = typeof body?.slug === "string" ? body.slug.trim() : "";

  // Slug: normalisasi ke huruf kecil + tanda hubung (judul -> slug otomatis di UI).
  const slug = rawSlug
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

  if (!title) return err("Judul tryout wajib diisi", 400);
  if (!slug) return err("Slug tidak valid — gunakan huruf/angka (contoh: tryout-skd-4)", 400);

  // Config: pakai body.config bila ada, fallback default; sanitasi count per subtes.
  const baseConfig = body?.config && typeof body.config === "object" ? body.config : DEFAULT_EXAM_CONFIG;
  const safeCount = (v: unknown, fallback: number) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  // Mode: casual | ketat | resmi. Body.mode diutamakan; fallback ke body.strictMode (klien lama).
  const mode: ExamMode =
    body?.mode === "resmi" || body?.mode === "ketat" || body?.mode === "casual"
      ? body.mode
      : typeof body?.strictMode === "boolean"
        ? body.strictMode
          ? "ketat"
          : "casual"
        : examMode({ mode: baseConfig?.mode, strictMode: baseConfig?.strictMode });
  const hotsPercent = Math.round(
    Math.min(100, Math.max(0, Number(baseConfig?.hotsPercent) || 0))
  );
  const config = {
    twk: {
      count: safeCount(baseConfig?.twk?.count, DEFAULT_EXAM_CONFIG.twk.count),
      durationMin: DEFAULT_EXAM_CONFIG.twk.durationMin,
    },
    tiu: {
      count: safeCount(baseConfig?.tiu?.count, DEFAULT_EXAM_CONFIG.tiu.count),
      durationMin: DEFAULT_EXAM_CONFIG.tiu.durationMin,
    },
    tkp: {
      count: safeCount(baseConfig?.tkp?.count, DEFAULT_EXAM_CONFIG.tkp.count),
      durationMin: DEFAULT_EXAM_CONFIG.tkp.durationMin,
    },
    mode,
    // Mode ketat & resmi memakai pengawasan fokus; kasual tidak.
    strictMode: mode !== "casual",
    ...(hotsPercent > 0 ? { hotsPercent } : {}),
  };

  // Bank soal aktif per subtes harus cukup untuk jumlah yang diminta (count 0 = subtes tidak dipakai).
  const activeCount = await prisma.question.groupBy({
    by: ["subtes", "hots"],
    where: { active: true },
    _count: { _all: true },
  });
  const available: Record<string, { total: number; hots: number }> = {};
  for (const row of activeCount) {
    const a = (available[row.subtes] ??= { total: 0, hots: 0 });
    a.total += row._count._all;
    if (row.hots) a.hots += row._count._all;
  }
  for (const k of ["twk", "tiu", "tkp"] as const) {
    const need = config[k].count;
    if (need === 0) continue; // subtes tidak dipakai di tryout ini
    const sub = k.toUpperCase();
    const have = available[sub]?.total ?? 0;
    if (have < need) {
      return err(`Bank soal ${sub} hanya ${have}, kurang untuk ${need} soal. Impor soal dulu atau kurangi jumlah.`, 409);
    }
    const needHots = hotsCount(need, hotsPercent);
    if (needHots > 0) {
      const hotsHave = available[sub]?.hots ?? 0;
      if (hotsHave < needHots) {
        return err(`${hotsPercent}% HOTS butuh ${needHots} soal HOTS ${sub}, tersedia baru ${hotsHave}. Tandai lebih banyak soal HOTS atau turunkan persentase.`, 409);
      }
      const nonHotsHave = have - hotsHave;
      if (nonHotsHave < need - needHots) {
        return err(`${hotsPercent}% HOTS untuk ${sub} butuh ${need - needHots} soal non-HOTS, tersedia ${nonHotsHave}.`, 409);
      }
    }
  }

  const exists = await prisma.exam.findUnique({ where: { slug } });
  if (exists) return err(`Slug "${slug}" sudah dipakai tryout lain. Ubah judul atau slug-nya.`, 409);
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

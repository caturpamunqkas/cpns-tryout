import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { GUIDES_DIR } from "@/lib/media";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const MAX_SIZE = 25 * 1024 * 1024;

export const GET = withAuth("ADMIN", async (req) => {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const perPage = 10;

  const visParam = (url.searchParams.get("visibility") ?? "ALL").toUpperCase();
  const q = (url.searchParams.get("q") ?? "").trim();

  const where: Prisma.GuideDocWhereInput = {};
  if (visParam === "VISIBLE") where.visible = true;
  else if (visParam === "HIDDEN") where.visible = false;
  if (q) {
    where.OR = [{ title: { contains: q } }, { filename: { contains: q } }];
  }

  const [total, guides, visibleCount, hiddenCount] = await Promise.all([
    prisma.guideDoc.count({ where }),
    prisma.guideDoc.findMany({
      where,
      orderBy: { uploadedAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    prisma.guideDoc.count({ where: { visible: true } }),
    prisma.guideDoc.count({ where: { visible: false } }),
  ]);

  return json({
    total,
    page,
    perPage,
    counts: {
      ALL: visibleCount + hiddenCount,
      VISIBLE: visibleCount,
      HIDDEN: hiddenCount,
    },
    guides,
  });
});

export const POST = withAuth("ADMIN", async (req) => {
  const form = await req.formData().catch(() => null);
  if (!form) return err("Harus multipart", 400);
  const file = form.get("file");
  const title = typeof form.get("title") === "string" ? (form.get("title") as string).trim() : "";
  if (!(file instanceof File) || !title) return err("file dan title wajib", 400);
  if (file.size > MAX_SIZE) return err("Ukuran maksimal 25 MB", 400);
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return err("Hanya file PDF", 400);

  await mkdir(GUIDES_DIR, { recursive: true });
  const filename = `${randomBytes(8).toString("hex")}-${file.name}`;
  await writeFile(join(GUIDES_DIR, filename), Buffer.from(await file.arrayBuffer()));

  const doc = await prisma.guideDoc.create({ data: { title, filename, sizeBytes: file.size } });
  return json({ id: doc.id, title: doc.title }, 201);
});

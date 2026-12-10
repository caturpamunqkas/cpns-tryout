import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { GUIDES_DIR } from "@/lib/media";
import { unlink } from "node:fs/promises";
import { join } from "node:path";

export const PATCH = withAuth("ADMIN", async (req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const body = await req.json().catch(() => null);
  const g = await prisma.guideDoc.findUnique({ where: { id } });
  if (!g) return err("Panduan tidak ditemukan", 404);

  const data: Record<string, unknown> = {};
  if (typeof body?.title === "string" && body.title.trim()) data.title = body.title.trim();
  if (typeof body?.visible === "boolean") data.visible = body.visible;
  if (Object.keys(data).length === 0) return err("Tidak ada perubahan", 400);
  await prisma.guideDoc.update({ where: { id }, data });
  return json({ ok: true });
});

export const DELETE = withAuth("ADMIN", async (_req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const g = await prisma.guideDoc.findUnique({ where: { id } });
  if (!g) return err("Panduan tidak ditemukan", 404);
  await prisma.guideDoc.delete({ where: { id } });
  await unlink(join(GUIDES_DIR, g.filename)).catch(() => {});
  return json({ ok: true });
});

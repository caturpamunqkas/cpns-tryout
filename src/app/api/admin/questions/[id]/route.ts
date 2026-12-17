import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";

export const PATCH = withAuth("ADMIN", async (req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const body = await req.json().catch(() => null);
  const q = await prisma.question.findUnique({ where: { id } });
  if (!q) return err("Soal tidak ditemukan", 404);

  const data: Record<string, unknown> = {};
  if (typeof body?.active === "boolean") data.active = body.active;
  if (typeof body?.hots === "boolean") data.hots = body.hots;
  if (typeof body?.category === "string" && body.category.trim()) data.category = body.category.trim();
  if (typeof body?.contentMd === "string" && body.contentMd.trim()) data.contentMd = body.contentMd;
  if (Object.keys(data).length === 0) return err("Tidak ada perubahan", 400);
  await prisma.question.update({ where: { id }, data });
  return json({ ok: true });
});

export const DELETE = withAuth("ADMIN", async (_req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const q = await prisma.question.findUnique({ where: { id } });
  if (!q) return err("Soal tidak ditemukan", 404);
  // Soal yang sudah ter-snapshot ke attempt tidak boleh dihapus (reproducibility pembahasan)
  const used = await prisma.attemptQuestion.count({ where: { questionId: id } });
  if (used > 0) return err(`Soal dipakai ${used} attempt — nonaktifkan saja`, 409);
  await prisma.question.delete({ where: { id } });
  return json({ ok: true });
});

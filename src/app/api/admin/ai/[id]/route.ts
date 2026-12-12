import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";

/** DELETE /api/admin/ai/[id] — hapus satu API key. */
export const DELETE = withAuth("ADMIN", async (_req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const existing = await prisma.aiKey.findUnique({ where: { id } });
  if (!existing) return err("API key tidak ditemukan", 404);
  await prisma.aiKey.delete({ where: { id } });
  return json({ ok: true });
});

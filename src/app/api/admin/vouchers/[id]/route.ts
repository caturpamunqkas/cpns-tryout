import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";

/** DELETE /api/admin/vouchers/[id] — hapus voucher yang belum dipakai. */
export const DELETE = withAuth("ADMIN", async (_req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const v = await prisma.voucher.findUnique({ where: { id } });
  if (!v) return err("Voucher tidak ditemukan", 404);
  if (v.usedById) return err("Voucher sudah dipakai, tidak bisa dihapus", 409);
  await prisma.voucher.delete({ where: { id } });
  return json({ ok: true });
});

import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { cleanFeatures, cleanStringArray } from "@/lib/packages";

/** PATCH — perbarui paket (kode tidak bisa diubah agar voucher/riwayat tetap valid). */
export const PATCH = withAuth("ADMIN", async (req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const pkg = await prisma.package.findUnique({ where: { id } });
  if (!pkg) return err("Paket tidak ditemukan", 404);

  const body = await req.json().catch(() => null);
  const data: Record<string, unknown> = {};

  if (typeof body?.name === "string" && body.name.trim()) data.name = body.name.trim();

  if (body?.quota !== undefined) {
    const q = Math.floor(Number(body.quota));
    if (!Number.isFinite(q) || q < 0) return err("Kuota harus angka ≥ 0", 400);
    data.quota = q;
  }
  if (body?.price !== undefined) {
    const price = Math.floor(Number(body.price));
    if (!Number.isFinite(price) || price < 0) return err("Harga harus angka ≥ 0", 400);
    data.price = price;
  }
  if (body?.durationDays !== undefined) {
    if (body.durationDays === null || body.durationDays === "") {
      data.durationDays = null;
    } else {
      const d = Math.floor(Number(body.durationDays));
      if (!Number.isFinite(d) || d <= 0) return err("Masa berlaku harus angka hari > 0", 400);
      data.durationDays = d;
    }
  }
  if (body?.tagline !== undefined) data.tagline = typeof body.tagline === "string" ? body.tagline.trim() || null : null;
  if (body?.badge !== undefined) data.badge = typeof body.badge === "string" ? body.badge.trim() || null : null;
  if (body?.highlights !== undefined) data.highlights = JSON.stringify(cleanStringArray(body.highlights));
  if (body?.features !== undefined) data.features = JSON.stringify(cleanFeatures(body.features));
  if (body?.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) data.sortOrder = Math.floor(Number(body.sortOrder));
  if (typeof body?.active === "boolean") data.active = body.active;

  await prisma.package.update({ where: { id }, data });
  return json({ ok: true });
});

/** DELETE — hanya bila belum pernah dipakai peserta. */
export const DELETE = withAuth("ADMIN", async (_req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const used = await prisma.userPackage.count({ where: { packageId: id } });
  if (used > 0) {
    return err(`Paket sudah dipakai ${used} peserta — nonaktifkan saja agar tidak tampil di landing.`, 409);
  }
  await prisma.package.deleteMany({ where: { id } });
  return json({ ok: true });
});

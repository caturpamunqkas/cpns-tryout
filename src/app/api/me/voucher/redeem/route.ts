import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";

/**
 * POST /api/me/voucher/redeem — peserta menukar kode voucher.
 * body: { code }. Logika aktivasi mengikuti route admin activate:
 * paket sama -> stack kuota; paket beda -> paket lama nonaktif, buat baru.
 */
export const POST = withAuth("PESERTA", async (req, { session }) => {
  const body = await req.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!code) return err("Kode voucher wajib diisi", 400);

  const voucher = await prisma.voucher.findUnique({ where: { code } });
  if (!voucher) return err("Kode voucher tidak ditemukan", 404);
  if (voucher.usedById) return err("Kode voucher sudah pernah dipakai", 409);
  if (voucher.expiresAt && voucher.expiresAt <= new Date()) return err("Kode voucher sudah kedaluwarsa", 410);

  const pkg = await prisma.package.findUnique({ where: { code: voucher.packageCode } });
  if (!pkg) return err("Paket voucher tidak dikenal", 400);
  const quota = voucher.quotaBonus ?? pkg.quota;
  const expiresAt = pkg.durationDays ? new Date(Date.now() + pkg.durationDays * 24 * 3600 * 1000) : null;

  const result = await prisma.$transaction(async (tx) => {
    // Tandai voucher dipakai (atomic, anti double-redeem race)
    const claimed = await tx.voucher.updateMany({
      where: { id: voucher.id, usedById: null },
      data: { usedById: session.uid, usedAt: new Date() },
    });
    if (claimed.count !== 1) throw new Error("Kode voucher sudah pernah dipakai");

    const existing = await tx.userPackage.findFirst({
      where: { userId: session.uid, active: true },
      orderBy: { activatedAt: "desc" },
    });

    let userPackage;
    if (existing && existing.packageId === pkg.id) {
      userPackage = await tx.userPackage.update({
        where: { id: existing.id },
        data: { quotaRemaining: { increment: quota }, expiresAt: expiresAt ?? existing.expiresAt },
      });
    } else {
      if (existing) {
        await tx.userPackage.update({ where: { id: existing.id }, data: { active: false } });
      }
      userPackage = await tx.userPackage.create({
        data: { userId: session.uid, packageId: pkg.id, quotaRemaining: quota, expiresAt, active: true },
      });
    }
    return userPackage;
  });

  return json({
    ok: true,
    packageCode: pkg.code,
    packageName: pkg.name,
    quotaAdded: quota,
    quotaRemaining: result.quotaRemaining,
  }, 201);
});

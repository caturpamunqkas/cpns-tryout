import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";

export const POST = withAuth("ADMIN", async (req, { params }) => {
  const id = Number(params.id);
  const body = await req.json().catch(() => null);
  const packageCode = typeof body?.packageCode === "string" ? body.packageCode : "";
  const expiresAt = typeof body?.expiresAt === "string" && body.expiresAt ? new Date(body.expiresAt) : null;
  if (!Number.isInteger(id)) return err("id tidak valid", 400);

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return err("User tidak ditemukan", 404);
  const pkg = await prisma.package.findUnique({ where: { code: packageCode } });
  if (!pkg) return err("Paket tidak dikenal. Periksa daftar paket di menu Paket & Harga.", 400);

  // Paket beda -> buat UserPackage baru (ganti packageId), jangan stack ke paket lama
  // agar fitur (dari packageId) mengikuti paket terbaru, bukan paket aktivasi pertama.
  const existing = await prisma.userPackage.findFirst({
    where: { userId: id, active: true },
    orderBy: { activatedAt: "desc" },
  });

  let userPackage;
  if (existing && existing.packageId === pkg.id) {
    // paket sama -> stack kuota
    userPackage = await prisma.userPackage.update({
      where: { id: existing.id },
      data: { quotaRemaining: { increment: pkg.quota }, expiresAt: expiresAt ?? existing.expiresAt },
    });
  } else {
    if (existing) {
      await prisma.userPackage.update({ where: { id: existing.id }, data: { active: false } });
    }
    userPackage = await prisma.userPackage.create({
      data: { userId: id, packageId: pkg.id, quotaRemaining: pkg.quota, expiresAt, active: true },
    });
  }
  return json({ userPackageId: userPackage.id, quotaRemaining: userPackage.quotaRemaining, packageCode }, 201);
});

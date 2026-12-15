import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { cleanFeatures, cleanStringArray, slugifyCode } from "@/lib/packages";

/** GET — daftar paket + jumlah pemakai (untuk halaman admin). */
export const GET = withAuth("ADMIN", async () => {
  const packages = await prisma.package.findMany({
    orderBy: [{ sortOrder: "asc" }, { quota: "asc" }, { id: "asc" }],
    include: { _count: { select: { userPackages: true } } },
  });
  return json({
    packages: packages.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      quota: p.quota,
      durationDays: p.durationDays,
      price: p.price,
      tagline: p.tagline,
      highlights: JSON.parse(p.highlights) as string[],
      badge: p.badge,
      sortOrder: p.sortOrder,
      active: p.active,
      features: JSON.parse(p.features) as string[],
      usedBy: p._count.userPackages,
    })),
  });
});

/** POST — buat paket baru. */
export const POST = withAuth("ADMIN", async (req) => {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name) return err("Nama paket wajib diisi", 400);

  const codeInput = typeof body?.code === "string" && body.code.trim() ? body.code : name;
  const code = slugifyCode(codeInput);
  if (!code) return err("Kode paket tidak valid", 400);

  const exists = await prisma.package.findUnique({ where: { code } });
  if (exists) return err(`Kode paket "${code}" sudah dipakai. Gunakan kode lain.`, 409);

  const quota = Math.floor(Number(body?.quota));
  if (!Number.isFinite(quota) || quota < 0) return err("Kuota harus angka ≥ 0", 400);

  const price = Math.floor(Number(body?.price ?? 0));
  if (!Number.isFinite(price) || price < 0) return err("Harga harus angka ≥ 0", 400);

  const durationRaw = body?.durationDays;
  let durationDays: number | null = null;
  if (durationRaw !== null && durationRaw !== undefined && durationRaw !== "") {
    const d = Math.floor(Number(durationRaw));
    if (!Number.isFinite(d) || d <= 0) return err("Masa berlaku harus angka hari > 0", 400);
    durationDays = d;
  }

  const created = await prisma.package.create({
    data: {
      code,
      name,
      quota,
      durationDays,
      price,
      tagline: typeof body?.tagline === "string" ? body.tagline.trim() || null : null,
      highlights: JSON.stringify(cleanStringArray(body?.highlights)),
      badge: typeof body?.badge === "string" ? body.badge.trim() || null : null,
      sortOrder: Number.isFinite(Number(body?.sortOrder)) ? Math.floor(Number(body.sortOrder)) : 0,
      active: body?.active !== false,
      features: JSON.stringify(cleanFeatures(body?.features)),
    },
  });
  return json({ id: created.id, code: created.code }, 201);
});

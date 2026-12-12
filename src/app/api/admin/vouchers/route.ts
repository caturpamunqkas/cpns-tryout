import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // tanpa I/O/0/1 biar tidak salah baca

function genCode(): string {
  let c = "";
  for (let i = 0; i < 10; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return `LCPNS-${c.slice(0, 5)}-${c.slice(5)}`;
}

const mask = (v: VoucherMask) => v;

interface VoucherMask {
  id: number;
  code: string;
  packageCode: string;
  expiresAt: Date | null;
  quotaBonus: number | null;
  usedById: number | null;
  usedAt: Date | null;
  createdAt: Date;
}

/** GET — daftar semua voucher (baru dulu). */
export const GET = withAuth("ADMIN", async () => {
  const vouchers = await prisma.voucher.findMany({
    orderBy: { id: "desc" },
    take: 200,
  });
  // Nama/email penukar diambil terpisah (hindari include relasi ke User)
  const userIds = [...new Set(vouchers.map((v) => v.usedById).filter((x): x is number => x != null))];
  const users = userIds.length > 0
    ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, email: true } })
    : [];
  const byId = new Map(users.map((u) => [u.id, u]));
  return json({
    vouchers: vouchers.map((v) => {
      const u = v.usedById ? byId.get(v.usedById) : null;
      return {
        id: v.id,
        code: v.code,
        packageCode: v.packageCode,
        expiresAt: v.expiresAt,
        quotaBonus: v.quotaBonus,
        usedAt: v.usedAt,
        usedByName: u?.name ?? null,
        usedByEmail: u?.email ?? null,
      };
    }),
  });
});

/** POST — generate voucher batch. body: { packageCode, count, expiresAt?, quotaBonus? } */
export const POST = withAuth("ADMIN", async (req) => {
  const body = await req.json().catch(() => null);
  const packageCode = typeof body?.packageCode === "string" ? body.packageCode.trim().toLowerCase() : "";
  const count = Math.floor(Number(body?.count));
  const expiresAt = typeof body?.expiresAt === "string" && body.expiresAt ? new Date(body.expiresAt) : null;
  const quotaBonus = body?.quotaBonus == null || body?.quotaBonus === "" ? null : Math.floor(Number(body.quotaBonus));

  if (!["lite", "basic", "pro"].includes(packageCode)) return err("packageCode harus lite/basic/pro", 400);
  if (!Number.isInteger(count) || count < 1 || count > 100) return err("count harus 1–100", 400);
  if (quotaBonus != null && (!Number.isInteger(quotaBonus) || quotaBonus < 0)) return err("quotaBonus tidak valid", 400);
  const pkg = await prisma.package.findUnique({ where: { code: packageCode } });
  if (!pkg) return err("Paket tidak dikenal", 400);

  const created: string[] = [];
  for (let i = 0; i < count; i++) {
    // retry bila kode tabrakan (10 karakter, kemungkinan kecil)
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = genCode();
      try {
        await prisma.voucher.create({ data: { code, packageCode, expiresAt, quotaBonus } });
        created.push(code);
        break;
      } catch {
        // unique violation -> coba kode baru
      }
    }
  }
  return json({ created }, 201);
});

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

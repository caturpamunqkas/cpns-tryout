import { PrismaClient, type Prisma, type UserPackage } from "@prisma/client";
import { PACKAGE_FEATURES, type Feature } from "./config";

type AnyDb = PrismaClient | Prisma.TransactionClient;

export interface StartCheck {
  ok: boolean;
  reason?: "no_package" | "expired" | "quota_zero";
}

export async function getActiveUserPackage(db: AnyDb, userId: number): Promise<UserPackage | null> {
  const ups = await db.userPackage.findMany({
    where: { userId, active: true },
    orderBy: { activatedAt: "desc" },
  });
  const now = new Date();
  for (const up of ups) {
    if (up.expiresAt && up.expiresAt <= now) continue;
    return up;
  }
  return null;
}

export async function canStartAttempt(db: AnyDb, userId: number): Promise<StartCheck> {
  const up = await getActiveUserPackage(db, userId);
  if (!up) {
    // bedakan: pernah punya tapi expired, atau tidak ada sama sekali
    const any = await db.userPackage.count({ where: { userId, active: true } });
    return any > 0 ? { ok: false, reason: "expired" } : { ok: false, reason: "no_package" };
  }
  if (up.quotaRemaining <= 0) return { ok: false, reason: "quota_zero" };
  return { ok: true };
}

/**
 * Fitur diperiksa terhadap SEMUA paket yang pernah dimiliki (bukan hanya aktif),
 * agar riwayat (pembahasan, grafik, analisis AI) tetap terlihat setelah paket
 * kedaluwarsa/kuota habis — sesuai spec (yang terkunci hanya attempt baru).
 */
export async function canUseFeature(db: AnyDb, userId: number, f: Feature): Promise<boolean> {
  const ups = await db.userPackage.findMany({
    where: { userId },
    include: { package: true },
  });
  for (const up of ups) {
    const pkg = up.package;
    if (!pkg) continue;
    const features = JSON.parse(pkg.features) as string[];
    // fallback ke kode paket hanya bila field features kosong
    const effective = features.length > 0 ? features : (PACKAGE_FEATURES[pkg.code] ?? []);
    if (effective.includes(f)) return true;
  }
  return false;
}

export async function consumeQuota(tx: Prisma.TransactionClient, userPackageId: number): Promise<boolean> {
  const res = await tx.userPackage.updateMany({
    where: { id: userPackageId, quotaRemaining: { gt: 0 } },
    data: { quotaRemaining: { decrement: 1 } },
  });
  return res.count === 1;
}

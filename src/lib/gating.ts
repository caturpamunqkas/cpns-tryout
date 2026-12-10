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

export async function canUseFeature(db: AnyDb, userId: number, f: Feature): Promise<boolean> {
  const up = await getActiveUserPackage(db, userId);
  if (!up) return false;
  const pkg = await db.package.findUnique({ where: { id: up.packageId } });
  if (!pkg) return false;
  const features = JSON.parse(pkg.features) as string[];
  // fitur dari kode paket bawaan (fallback jika field features tidak berisi)
  return features.includes(f) || (PACKAGE_FEATURES[pkg.code] ?? []).includes(f);
}

export async function consumeQuota(tx: Prisma.TransactionClient, userPackageId: number): Promise<boolean> {
  const up = await tx.userPackage.findUnique({ where: { id: userPackageId } });
  if (!up || up.quotaRemaining <= 0) return false;
  await tx.userPackage.update({
    where: { id: userPackageId },
    data: { quotaRemaining: { decrement: 1 } },
  });
  return true;
}

import { describe, expect, test } from "vitest";
import { abandonStaleAttempts } from "./gating";

/**
 * Test memakai DB test (DATABASE_URL=file:./prisma/test.db via vitest env).
 * Skema: buat user + userPackage aktif, buat attempt IN_PROGRESS lama & baru,
 * jalankan abandonStaleAttempts, cek status + kuota.
 */
describe("abandonStaleAttempts", () => {
  test("attempt IN_PROGRESS >2 jam -> ABANDONED + kuota kembali; yang baru tidak disentuh", async () => {
    const { PrismaClient } = await import("@prisma/client");
    const db = new PrismaClient();
    try {
      const now = Date.now();
      const user = await db.user.create({
        data: {
          email: `stale-${now}@test.local`,
          name: "Stale Test",
          passwordHash: "x",
          role: "PESERTA",
        },
      });
      const pkg = await db.package.create({
        data: { code: `stale-${now}`, name: "Paket Uji", quota: 5, features: "[]" },
      }).catch(() => null);
      const up = await db.userPackage.create({
        data: {
          userId: user.id,
          packageId: pkg!.id,
          quotaRemaining: 0, // kuota habis karena 1 attempt yatim "menyedot" 1
          active: true,
        },
      });
      const exam = await db.exam.create({
        data: {
          title: "Uji Stale",
          slug: `uji-stale-${now}`,
          config: JSON.stringify({ twk: { count: 1, durationMin: 30 }, tiu: { count: 1, durationMin: 40 }, tkp: { count: 1, durationMin: 40 } }),
        },
      });
      // attempt yatim (3 jam lalu) + attempt segar (baru saja)
      const oldAttempt = await db.attempt.create({
        data: { userId: user.id, examId: exam.id, startedAt: new Date(now - 3 * 60 * 60 * 1000), subtesState: "[]" },
      });
      const freshAttempt = await db.attempt.create({
        data: { userId: user.id, examId: exam.id, startedAt: new Date(now), subtesState: "[]" },
      });

      const n = await abandonStaleAttempts(db, now);
      expect(n).toBeGreaterThanOrEqual(1);

      const afterOld = await db.attempt.findUnique({ where: { id: oldAttempt.id } });
      const afterFresh = await db.attempt.findUnique({ where: { id: freshAttempt.id } });
      expect(afterOld!.status).toBe("ABANDONED");
      expect(afterOld!.finishedAt).not.toBeNull();
      expect(afterFresh!.status).toBe("IN_PROGRESS"); // yang baru tetap

      // kuota kembali 0 -> 1
      const upAfter = await db.userPackage.findUnique({ where: { id: up.id } });
      expect(upAfter!.quotaRemaining).toBe(1);

      // idempoten: panggil lagi tidak mengubah apa pun
      const n2 = await abandonStaleAttempts(db, now);
      expect(n2).toBe(0);
      const upFinal = await db.userPackage.findUnique({ where: { id: up.id } });
      expect(upFinal!.quotaRemaining).toBe(1);
    } finally {
      // cleanup
      await db.attempt.deleteMany({ where: { exam: { slug: { startsWith: "uji-stale-" } } } });
      await db.exam.deleteMany({ where: { slug: { startsWith: "uji-stale-" } } });
      await db.userPackage.deleteMany({ where: { user: { email: { startsWith: "stale-" } } } });
      await db.package.deleteMany({ where: { code: { startsWith: "stale-" } } });
      await db.user.deleteMany({ where: { email: { startsWith: "stale-" } } });
      await db.$disconnect();
    }
  });
});
